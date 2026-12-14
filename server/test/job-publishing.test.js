import assert from "node:assert/strict";
import test from "node:test";
import { publishAllDraftJobs } from "../src/lib/job-publishing.js";

test("publishes eligible draft jobs and returns the number updated", async () => {
  let query;
  const count = await publishAllDraftJobs({
    query: async (sql) => {
      query = sql;
      return { rows: [{ id: "job-1" }, { id: "job-2" }] };
    },
  });

  assert.equal(count, 2);
  assert.match(query, /UPDATE public\.jobs/);
  assert.match(query, /WHERE status = 'draft'/);
  assert.match(query, /deadline_at IS NULL OR deadline_at >= NOW\(\)/);
});
