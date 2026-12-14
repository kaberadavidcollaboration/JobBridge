import assert from "node:assert/strict";
import test from "node:test";
import { syncAkaziJobs } from "../src/ingestion/akazi.js";
import { syncImportedJobs } from "../src/ingestion/sync-imported-jobs.js";

const importedJob = {
  slug: "example-job",
  source_name: "Akazi Rwanda",
  external_id: "akazi-id",
  dedup_hash: "akazi:hash",
  title: "Operations Officer",
  organization: "Example Org",
  location: "Kigali",
  location_type: "Kigali",
  contract_type: "Full Time",
  category: "Other",
  posted_at: "2026-12-01T00:00:00.000Z",
  deadline_at: null,
  summary: "See source.",
  description: "Full job details.",
  image_url: "https://example.org/image.jpg",
  responsibilities: [],
  qualifications: [],
  official_apply_url: "https://example.org/login",
  source_url: "https://example.org/jobs?q=operations",
  status: "draft",
};

test("validates and imports Akazi listings as draft jobs", async () => {
  const statements = [];
  const result = await syncAkaziJobs({
    fetchJobs: async () => [importedJob],
    dbPool: {
      query: async (sql, values) => {
        statements.push({ sql, values });
        return sql.startsWith("SELECT") ? { rows: [] } : { rows: [{ id: "new" }] };
      },
    },
  });

  assert.deepEqual(result, { fetched: 1, imported: 1, skipped: 0 });
  assert.equal(statements[1].values[1], "Akazi Rwanda");
  assert.equal(statements[1].values.at(-1), "draft");
});

test("inserts new jobs and leaves status as a draft", async () => {
  const statements = [];
  const result = await syncImportedJobs({
    sourceJobs: [importedJob],
    normalizeJob: (job) => job,
    dbPool: {
      query: async (sql, values) => {
        statements.push({ sql, values });
        return sql.startsWith("SELECT") ? { rows: [] } : { rows: [{ id: "new" }] };
      },
    },
  });

  assert.deepEqual(result, { imported: 1, skipped: 0 });
  assert.match(statements[1].sql, /ON CONFLICT DO NOTHING/);
  assert.equal(statements[1].values.at(-1), "draft");
});

test("skips a cross-source job matching normalized title and organization", async () => {
  const statements = [];
  const result = await syncImportedJobs({
    sourceJobs: [importedJob],
    normalizeJob: (job) => job,
    dbPool: {
      query: async (sql) => {
        statements.push(sql);
        return { rows: [{ id: "existing", source_name: "ReliefWeb API", external_id: "123" }] };
      },
    },
  });

  assert.deepEqual(result, { imported: 0, skipped: 1 });
  assert.equal(statements.length, 1);
});

test("refreshes the matching source record without changing its review status", async () => {
  const statements = [];
  const result = await syncImportedJobs({
    sourceJobs: [importedJob],
    normalizeJob: (job) => job,
    dbPool: {
      query: async (sql) => {
        statements.push(sql);
        if (sql.startsWith("SELECT")) {
          return { rows: [{ id: "existing", source_name: importedJob.source_name, external_id: importedJob.external_id }] };
        }
        return { rows: [] };
      },
    },
  });

  assert.deepEqual(result, { imported: 1, skipped: 0 });
  assert.match(statements[1], /UPDATE public\.jobs/);
  assert.doesNotMatch(statements[1], /status\s*=/i);
  assert.match(statements[1], /description = COALESCE/);
  assert.match(statements[1], /image_url = COALESCE/);
  assert.match(statements[1], /summary LIKE 'Job listing published by/);
});
