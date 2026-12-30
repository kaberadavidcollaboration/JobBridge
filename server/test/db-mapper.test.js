import test from "node:test";
import assert from "node:assert/strict";
import { toDatabaseRow } from "../src/ingestion/db-mapper.js";

const validJob = {
  sourceName: "ReliefWeb",
  externalId: "12345",
  title: "Programme Officer",
  company: "Example Organization",
  location: "Kigali, Rwanda",
  countryCode: "RWA",
  city: "Kigali",
  postedAt: "2026-12-10T10:00:00Z",
  deadlineAt: "2027-01-15T23:59:00Z",
  description: "Manage programme activities in Rwanda.",
  originalUrl: "https://reliefweb.int/job/12345",
  officialApplyUrl: "https://example.org/careers/12345",
  rawSourcePayload: {
    id: "12345",
    fields: {
      title: "Programme Officer",
    },
  },
};

test("maps a valid Rwanda job to database columns", () => {
  const row = toDatabaseRow(validJob);

  assert.equal(row.source_name, "ReliefWeb");
  assert.equal(row.external_id, "12345");
  assert.equal(row.title, "Programme Officer");
  assert.equal(row.organization, "Example Organization");
  assert.equal(row.country_code, "RW");
  assert.equal(row.city, "Kigali");
  assert.equal(row.category, "General");
  assert.equal(row.deadline_at, "2027-01-15T23:59:00.000Z");
  assert.equal(row.source_url, validJob.originalUrl);
  assert.equal(row.official_apply_url, validJob.officialApplyUrl);
  assert.equal(row.status, "active");
  assert.equal(row.review_status, "approved");
  assert.equal(row.eligibility_status, "rwanda_based");
  assert.equal(row.eligibility_evidence.sourceUrl, validJob.originalUrl);
  assert.deepEqual(
    row.raw_source_payload.sourcePayload,
    validJob.rawSourcePayload,
  );
  assert.ok(row.last_synced_at);
});

test("stores source-provided categories and keeps them in the raw payload", () => {
  const job = {
    ...validJob,
    categories: ["Health", "Nutrition"],
  };

  const row = toDatabaseRow(job);

  assert.equal(row.category, "Health");
  assert.deepEqual(row.raw_source_payload.sourceCategories, job.categories);
});

test("prefers an explicit category over source category tags", () => {
  const row = toDatabaseRow({
    ...validJob,
    category: "Public Health",
    categories: ["Health", "Nutrition"],
  });

  assert.equal(row.category, "Public Health");
});

test("keeps the application URL empty instead of using the listing URL", () => {
  const job = {
    ...validJob,
    officialApplyUrl: undefined,
    applyUrl: undefined,
  };

  const row = toDatabaseRow(job);
  assert.equal(row.official_apply_url, null);
  assert.equal(row.source_url, validJob.originalUrl);
  assert.equal(row.status, "draft");
  assert.equal(row.review_status, "pending");
});

test("rejects an HTTP application URL", () => {
  const job = {
    ...validJob,
    officialApplyUrl: "http://example.org/apply",
  };

  assert.throws(() => toDatabaseRow(job), /application URL must use HTTPS/i);
});

test("keeps employer and unverified source jobs in draft", () => {
  const employerJob = {
    ...validJob,
    sourceName: "Employer submission",
  };
  const unverifiedJob = {
    ...validJob,
    location: "Remote",
    countryCode: null,
    description: "Must be based in the region.",
  };

  assert.equal(toDatabaseRow(employerJob).status, "draft");
  assert.equal(toDatabaseRow(unverifiedJob).status, "draft");
});

test("does not publish expired listings or treat the listing page as the apply URL", () => {
  const expiredJob = {
    ...validJob,
    deadlineAt: "2020-01-01T00:00:00Z",
  };
  const sameUrlJob = {
    ...validJob,
    officialApplyUrl: validJob.originalUrl,
  };

  const expiredRow = toDatabaseRow(expiredJob);
  const sameUrlRow = toDatabaseRow(sameUrlJob);
  assert.equal(expiredRow.status, "draft");
  assert.equal(sameUrlRow.status, "draft");
  assert.equal(sameUrlRow.official_apply_url, null);
});

test("rejects an invalid listing URL", () => {
  const job = {
    ...validJob,
    originalUrl: "not-a-valid-url",
  };

  assert.throws(
    () => toDatabaseRow(job),
    /Invalid URL/,
  );
});

test("rejects an invalid deadline", () => {
  const job = {
    ...validJob,
    deadlineAt: "not-a-date",
  };

  assert.throws(
    () => toDatabaseRow(job),
   /the job deadline is invalid/i,
  );
});

test("rejects missing source information", () => {
  const job = {
    ...validJob,
    sourceName: "",
  };

  assert.throws(
    () => toDatabaseRow(job),
    /source name and original listing URL are required/,
  );
});