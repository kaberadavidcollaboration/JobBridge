import test from "node:test";
import assert from "node:assert/strict";
import { enhanceJobsCsv } from "../src/lib/csv-enhancer.js";

test("enhances missing category, summary, location, contract, and skills", () => {
  const csv = `title,organization,location,application_url,source_url,source,description\r\n` +
    `"Programme Officer","Example","Rwanda","https://reliefweb.int/apply","https://reliefweb.int/job/123","ReliefWeb","Location: Kigali, Rwanda. Project management and monitoring responsibilities."`;

  const result = enhanceJobsCsv(csv);

  assert.equal(result.failed, 0);
  assert.equal(result.enhanced, 1);
  assert.match(result.csv, /Monitoring & Evaluation/);
  assert.match(result.csv, /Project management/);
  assert.match(result.csv, /Monitoring and evaluation/);
  assert.match(result.csv, /Kigali/);
});
