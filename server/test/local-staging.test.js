import { assessRwandaEligibility } from "../src/ingestion/rwanda-eligibility.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalStagingStore } from "../src/ingestion/local-staging.js";

async function createTestStore() {
  const directory = await mkdtemp(join(tmpdir(), "jobbridge-staging-"));
  const filePath = join(directory, "staging.json");

  return {
    store: createLocalStagingStore({ filePath }),
    filePath,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}

const sampleJob = {
  title: "Software Developer",
  company: "Example Company",
  location: "Remote",
  url: "https://example.com/jobs/software-developer",
  originalUrl: "https://example.com/jobs/software-developer",
  sourceName: "Example Source",
  description: "A software developer opportunity.",
};

test("saves a new job with pending review status", async () => {
  const context = await createTestStore();

  try {
    const added = await context.store.upsertJobs([sampleJob]);
    const jobs = await context.store.getJobs();

    assert.equal(added, 1);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].reviewStatus, "pending");
    assert.ok(jobs[0].id);
    assert.ok(jobs[0].importedAt);
  } finally {
    await context.cleanup();
  }
});
test("classifies Rwanda-based jobs correctly", () => {
  const result = assessRwandaEligibility({
    ...sampleJob,
    location: "Kigali, Rwanda",
  });

  assert.equal(result.status, "rwanda_based");
});

test("does not automatically qualify jobs with unconfirmed eligibility", () => {
  const result = assessRwandaEligibility({
    ...sampleJob,
    location: "Remote",
    description: "A remote software developer opportunity.",
  });

  assert.equal(result.status, "unconfirmed");
});
test("does not create duplicate jobs for the same URL", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([sampleJob]);

    const addedAgain = await context.store.upsertJobs([
      { ...sampleJob, title: "Updated Software Developer" },
    ]);

    const jobs = await context.store.getJobs();

    assert.equal(addedAgain, 0);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].title, "Updated Software Developer");
  } finally {
    await context.cleanup();
  }
});

test("preserves approval when an unchanged approved job is re-imported", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([sampleJob]);

    const content = JSON.parse(await readFile(context.filePath, "utf8"));
    const approvalDate = "2026-12-24T08:00:00.000Z";

    content.jobs[0].reviewStatus = "approved";
    content.jobs[0].approvedAt = approvalDate;

    await writeFile(context.filePath, JSON.stringify(content, null, 2), "utf8");

    await context.store.upsertJobs([sampleJob]);

    const jobs = await context.store.getJobs();

    assert.equal(jobs[0].reviewStatus, "approved");
    assert.equal(jobs[0].approvedAt, approvalDate);
  } finally {
    await context.cleanup();
  }
});

test("requires renewed review when an approved job changes", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([sampleJob]);

    const content = JSON.parse(await readFile(context.filePath, "utf8"));

    content.jobs[0].reviewStatus = "approved";
    content.jobs[0].approvedAt = "2026-12-24T08:00:00.000Z";
    content.jobs[0].publishedAt = "2026-12-24T08:10:00.000Z";
    content.jobs[0].publishedJobId = "online-job-123";

    await writeFile(context.filePath, JSON.stringify(content, null, 2), "utf8");

    await context.store.upsertJobs([
      { ...sampleJob, title: "Updated Software Developer" },
    ]);

    const jobs = await context.store.getJobs();

    assert.equal(jobs[0].reviewStatus, "pending");
    assert.equal(jobs[0].approvedAt, undefined);
    assert.equal(jobs[0].publicationStatus, "review_required");
    assert.equal(jobs[0].publishedJobId, "online-job-123");
  } finally {
    await context.cleanup();
  }
});
test("stores Rwanda eligibility with each imported job", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([
      {
        ...sampleJob,
        location: "Kigali, Rwanda",
      },
    ]);

    const jobs = await context.store.getJobs();

    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].rwandaEligibility.status, "rwanda_based");
    assert.ok(jobs[0].rwandaEligibility.reason);
  } finally {
    await context.cleanup();
  }
});

test("excludes unconfirmed opportunities from the publishing queue", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([
      {
        ...sampleJob,
        location: "Remote",
        description: "Remote software developer opportunity.",
        officialApplyUrl: "https://example.com/apply",
      },
    ]);

    const content = JSON.parse(
      await readFile(context.filePath, "utf8"),
    );

    content.jobs[0].reviewStatus = "approved";
    content.jobs[0].approvedAt = "2026-12-24T08:00:00.000Z";

    await writeFile(
      context.filePath,
      JSON.stringify(content, null, 2),
      "utf8",
    );

    const publishableJobs = await context.store.getPublishableJobs();

    assert.equal(publishableJobs.length, 0);
  } finally {
    await context.cleanup();
  }
});
test("allows approved Rwanda-eligible jobs into the publishing queue", async () => {
  const context = await createTestStore();

  try {
    await context.store.upsertJobs([
      {
        ...sampleJob,
        location: "Kigali, Rwanda",
        officialApplyUrl: "https://example.com/apply",
        deadlineAt: "2027-12-31T23:59:59.000Z",
      },
    ]);

    const content = JSON.parse(
      await readFile(context.filePath, "utf8"),
    );

    content.jobs[0].reviewStatus = "approved";
    content.jobs[0].approvedAt = "2026-12-24T08:00:00.000Z";

    await writeFile(
      context.filePath,
      JSON.stringify(content, null, 2),
      "utf8",
    );

    const publishableJobs = await context.store.getPublishableJobs();

    assert.equal(publishableJobs.length, 1);
    assert.equal(
      publishableJobs[0].rwandaEligibility.status,
      "rwanda_based",
    );
  } finally {
    await context.cleanup();
  }
});