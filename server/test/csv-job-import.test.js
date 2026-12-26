import assert from "node:assert/strict";
import test from "node:test";
import { parseJobsCsv } from "../src/lib/csv-job-import.js";

test("maps the sample CSV headers and supports quoted commas", () => {
  const [record] = parseJobsCsv(
    'title,company,location,summary,description,application_url\r\n' +
    '"Senior Developer","Payne, Roberts and Davis",Remote,"Short role summary.","Build, test, and ship.",https://example.org/apply\r\n',
  );

  assert.equal(record.row, 2);
  assert.equal(record.job.title, "Senior Developer");
  assert.equal(record.job.organization, "Payne, Roberts and Davis");
  assert.equal(record.job.summary, "Short role summary.");
  assert.equal(record.job.description, "Build, test, and ship.");
  assert.equal(record.job.official_apply_url, "https://example.org/apply");
});

test("imports descriptions from common job-description header names", () => {
  for (const header of ["Job Description", "job_description", "Full Job Description"]) {
    const [record] = parseJobsCsv(
      `title,company,location,${header},application_url\n` +
      "Developer,Example,Remote,Long-form details,https://example.org/apply\n",
    );

    assert.equal(record.job.description, "Long-form details", header);
  }
});

test("rejects CSVs missing required columns or with unclosed quoted fields", () => {
  assert.throws(() => parseJobsCsv("title,location\nRole,Remote"), /missing required columns/);
  assert.throws(
    () => parseJobsCsv('title,company,location,application_url\n"Role,Acme,Remote,https://example.org'),
    /unclosed quoted field/,
  );
});

test("reports rows whose column count does not match the header", () => {
  const [record] = parseJobsCsv(
    "title,company,location,application_url\nRole,Acme,Remote,https://example.org,extra",
  );
  assert.equal(record.row, 2);
  assert.match(record.error, /Expected 4 columns but found 5/);
});
