import assert from "node:assert/strict";
import test from "node:test";
import { syncReliefWebApiJobs } from "../src/ingestion/sync-reliefweb-api.js";

const sourceJob = {
  id: 123,
  fields: {
    title: "Rwanda Public Health Officer",
    url: "https://reliefweb.int/job/123",
    source: [{ name: "Example Organization" }],
    date: { created: "2026-12-01T10:00:00Z" },
    country: [{ iso3: "RWA", name: "Rwanda" }],
    city: [{ name: "Kigali" }],
    type: [{ name: "Full-time" }],
    career_categories: [{ name: "Health" }],
    "how_to_apply-html": '<a href="https://example.org/careers">Apply here</a>',
  },
};

test("imports normalized Rwanda API jobs as drafts through shared deduplication", async () => {
  const queries = [];
  const result = await syncReliefWebApiJobs({
    fetchJobs: async () => [sourceJob],
    dbPool: {
      query: async (...args) => {
        queries.push(args);
        if (args[0].startsWith("SELECT")) return { rows: [] };
        return { rows: [{ id: "new-job" }] };
      },
    },
  });

  assert.deepEqual(result, { fetched: 1, imported: 1, skipped: 0 });
  assert.equal(queries.length, 2);
  assert.equal(queries[1][1][1], "ReliefWeb API");
  assert.equal(queries[1][1].at(-1), "draft");
});

test("does not write jobs when the ReliefWeb API request fails", async () => {
  await assert.rejects(syncReliefWebApiJobs({
    fetchJobs: async () => { throw new Error("HTTP 403"); },
    dbPool: { query: async () => assert.fail("must not write without a valid API response") },
  }), /HTTP 403/);
});
