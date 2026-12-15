import assert from "node:assert/strict";
import test from "node:test";
import { syncReliefWebJobs } from "../src/ingestion/sync-reliefweb.js";

const feed = `<?xml version="1.0"?>
<rss version="2.0"><channel><item>
  <title>Rwanda Programme Officer</title>
  <link>https://reliefweb.int/job/456/rwanda-programme-officer</link>
  <guid isPermaLink="true">https://reliefweb.int/job/456/rwanda-programme-officer</guid>
  <pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate>
  <description>&lt;div class="tag country"&gt;Country: Rwanda&lt;/div&gt;&lt;div class="tag source"&gt;Organization: Example Organization&lt;/div&gt;</description>
</item></channel></rss>`;

test("imports only Rwanda RSS listings as drafts through shared deduplication", async () => {
  const queries = [];
  const result = await syncReliefWebJobs({
    dbPool: {
      query: async (...args) => {
        queries.push(args);
        if (args[0].startsWith("SELECT")) return { rows: [] };
        return { rows: [{ id: "new-job" }] };
      },
    },
    fetchFeed: async () => feed,
  });

  assert.deepEqual(result, { fetched: 1, imported: 1, skipped: 0, imagesFound: 0 });
  assert.equal(queries.length, 2);
  assert.match(queries[0][0], /LOWER\(BTRIM\(source_url\)\)/);
  assert.match(queries[0][0], /organization/);
  assert.match(queries[1][0], /ON CONFLICT DO NOTHING/);
  assert.equal(queries[1][1].at(-1), "draft");
});

test("does not write jobs when the RSS request fails", async () => {
  await assert.rejects(syncReliefWebJobs({
    fetchFeed: async () => { throw new Error("HTTP 403"); },
    dbPool: { query: async () => assert.fail("must not write without a valid feed") },
  }), /HTTP 403/);
});
