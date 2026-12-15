import assert from "node:assert/strict";
import test from "node:test";
import { syncImyanyaJobs } from "../src/ingestion/sync-imyanya.js";

const feed = `<?xml version="1.0"?>
<rss version="2.0"><channel><item>
  <title>Scholarship Opportunities</title>
  <link>https://imyanya.rw/viec-lam/scholarship-opportunities</link>
  <guid>imyanya-scholarship-123</guid>
</item></channel></rss>`;

test("imports every Imyanya feed item as a draft through shared deduplication", async () => {
  const queries = [];
  const result = await syncImyanyaJobs({
    dbPool: {
      query: async (...args) => {
        queries.push(args);
        if (args[0].startsWith("SELECT")) return { rows: [] };
        return { rows: [{ id: "new-listing" }] };
      },
    },
    fetchFeed: async () => feed,
  });

  assert.deepEqual(result, { fetched: 1, imported: 1, skipped: 0 });
  assert.equal(queries.length, 2);
  assert.match(queries[0][0], /LOWER\(BTRIM\(source_url\)\)/);
  assert.match(queries[1][0], /ON CONFLICT DO NOTHING/);
  assert.equal(queries[1][1].at(-1), "draft");
});

test("does not write jobs when the RSS request fails", async () => {
  await assert.rejects(syncImyanyaJobs({
    fetchFeed: async () => { throw new Error("temporary error"); },
    dbPool: { query: async () => assert.fail("must not write without a valid feed") },
    maxAttempts: 1,
  }), /RSS fetch failed/);
});
