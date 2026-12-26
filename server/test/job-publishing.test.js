import assert from "node:assert/strict";
import test from "node:test";
import {
  approveJob,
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