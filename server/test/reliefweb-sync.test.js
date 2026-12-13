import assert from "node:assert/strict";
import test from "node:test";
import { syncReliefWebJobs } from "../src/ingestion/sync-reliefweb.js";

const sourceJob = {
  id: 456,
  fields: {
    title: "Rwanda Programme Officer",
    url: "https://reliefweb.int/node/456",
    country: [{ name: "Rwanda", iso3: "RWA" }],
    city: [{ name: "Kigali" }],
    source: [{ name: "Example Organization" }],
    date: { created: "2026-12-01T10:00:00Z" },
    how_to_apply: 'Apply at <a href="https://example.org/careers">Apply here</a>',
  },
};

test("upserts matching source IDs as drafts without changing reviewed status on updates", async () => {
  const queries = [];
  const result = await syncReliefWebJobs({
    appname: "approved-jobbridge",
    dbPool: { query: async (...args) => { queries.push(args); return { rowCount: 1 }; } },
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ data: [sourceJob], count: 1, totalCount: 1 }),
    }),
  });

  assert.deepEqual(result, { fetched: 1, imported: 1, skipped: 0 });
  assert.equal(queries.length, 1);
  assert.match(queries[0][0], /ON CONFLICT \(source_name, external_id\) DO UPDATE/);
  assert.match(queries[0][0], /'draft'/);
  assert.doesNotMatch(queries[0][0].split("DO UPDATE SET")[1], /status\s*=/i);
});

test("does not fetch when the approved appname is absent", async () => {
  let fetchCalled = false;
  await assert.rejects(
    syncReliefWebJobs({
      appname: "",
      fetchImpl: async () => { fetchCalled = true; },
      dbPool: { query: async () => assert.fail("must not write without appname") },
    }),
    (error) => error.status === 503 && /RELIEFWEB_APPNAME/.test(error.message),
  );
  assert.equal(fetchCalled, false);
});
