import assert from "node:assert/strict";
import test from "node:test";
import {
  approveJob,
  backfillMissingDescription,
  publishDraftJob,
  publishAllDraftJobs,
} from "../src/lib/job-publishing.js";

test("approves only confirmed Rwanda-eligible draft jobs", async () => {
  let capturedSql;
  let capturedValues;

  const result = await approveJob(
    "rwanda-developer",
    "admin-1",
    "rwanda_eligible",
    {
      sourceUrl: "https://example.org/eligibility",
      reason: "The employer confirms Rwanda applicants are eligible.",
    },
    {
      query: async (sql, values) => {
        capturedSql = sql;
        capturedValues = values;
        return {
          rows: [{
            id: "job-1",
            slug: "rwanda-developer",
            review_status: "approved",
            eligibility_status: "rwanda_eligible",
          }],
        };
      },
    },
  );

  assert.equal(result.review_status, "approved");
  assert.match(capturedSql, /status = 'draft'/);
  assert.match(capturedSql, /official_apply_url/);
  assert.match(capturedSql, /deadline_at/);
  assert.match(capturedSql, /approval_content_hash/);
  assert.equal(capturedValues[0], "rwanda_eligible");
  assert.equal(capturedValues[2], "admin-1");
  assert.equal(capturedValues[3], "rwanda-developer");
});

test("rejects unconfirmed eligibility before database access", async () => {
  let databaseCalled = false;

  await assert.rejects(
    approveJob(
      "rwanda-developer",
      "admin-1",
      "unconfirmed",
      {},
      {
        query: async () => {
          databaseCalled = true;
          return { rows: [] };
        },
      },
    ),
    /confirmed Rwanda eligibility status is required/i,
  );

  assert.equal(databaseCalled, false);
});

test("rejects invalid eligibility evidence before database access", async () => {
  let databaseCalled = false;

  await assert.rejects(
    approveJob(
      "rwanda-developer",
      "admin-1",
      "rwanda_based",
      [],
      {
        query: async () => {
          databaseCalled = true;
          return { rows: [] };
        },
      },
    ),
    /eligibility evidence must be an object/i,
  );

  assert.equal(databaseCalled, false);
});

test("does not approve a job that fails database approval conditions", async () => {
  await assert.rejects(
    approveJob(
      "expired-job",
      "admin-1",
      "rwanda_based",
      {
        sourceUrl: "https://example.org/evidence",
        reason: "Confirmed in Rwanda.",
      },
      {
        query: async () => ({ rows: [] }),
      },
    ),
    /does not meet the approval requirements/i,
  );
});

test("backfills a missing job description and resets its publication approval", async () => {
  let capturedSql;
  let capturedValues;

  const updatedJob = await backfillMissingDescription(
    "job-1",
    "  Full job details  ",
    {
      query: async (sql, values) => {
        capturedSql = sql;
        capturedValues = values;
        return {
          rows: [{
            id: "job-1",
            slug: "developer",
            description: "Full job details",
            status: "draft",
            review_status: "pending",
          }],
        };
      },
    },
  );

  assert.equal(updatedJob.description, "Full job details");
  assert.equal(updatedJob.status, "draft");
  assert.equal(updatedJob.review_status, "pending");
  assert.deepEqual(capturedValues, ["Full job details", "job-1"]);
  assert.match(capturedSql, /description IS NULL OR BTRIM\(description\) = ''/);
  assert.match(capturedSql, /status <> 'closed'/);
  assert.match(capturedSql, /approval_content_hash = NULL/);
});

test("does not write a blank description to the database", async () => {
  let databaseCalled = false;

  const updatedJob = await backfillMissingDescription(
    "job-1",
    "  ",
    {
      query: async () => {
        databaseCalled = true;
        return { rows: [] };
      },
    },
  );

  assert.equal(updatedJob, null);
  assert.equal(databaseCalled, false);
});

test("publishes only approved, verified, unchanged Rwanda-eligible drafts", async () => {
  let query;

  const count = await publishAllDraftJobs({
    query: async (sql) => {
      query = sql;
      return {
        rows: [{ id: "job-1" }, { id: "job-2" }],
      };
    },
  });

  assert.equal(count, 2);
  assert.match(query, /UPDATE public\.jobs/);
  assert.match(query, /status = 'draft'/);
  assert.match(query, /review_status = 'approved'/);
  assert.match(query, /eligibility_status IN/);
  assert.match(query, /approval_content_hash/);
  assert.match(query, /official_apply_url/);
  assert.match(query, /deadline_at IS NULL OR deadline_at >= NOW\(\)/);
});

test("publishes one approved Rwanda-eligible draft using the same safeguards", async () => {
  let capturedSql;
  let capturedValues;

  const job = await publishDraftJob("rwanda-developer", {
    query: async (sql, values) => {
      capturedSql = sql;
      capturedValues = values;
      return { rows: [{ id: "job-1", slug: "rwanda-developer", status: "active" }] };
    },
  });

  assert.equal(job.status, "active");
  assert.deepEqual(capturedValues, ["rwanda-developer"]);
  assert.match(capturedSql, /status = 'draft'/);
  assert.match(capturedSql, /review_status = 'approved'/);
  assert.match(capturedSql, /eligibility_status IN/);
  assert.match(capturedSql, /approval_content_hash/);
  assert.match(capturedSql, /official_apply_url/);
  assert.match(capturedSql, /deadline_at IS NULL OR deadline_at >= NOW\(\)/);
});

test("does not publish an ineligible or unapproved draft", async () => {
  await assert.rejects(
    publishDraftJob("unapproved-job", {
      query: async () => ({ rows: [] }),
    }),
    /does not meet the publication requirements/i,
  );
});