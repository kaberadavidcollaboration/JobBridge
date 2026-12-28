import assert from "node:assert/strict";
import test from "node:test";
import { parseJobsCsv } from "../src/lib/csv-job-import.js";
import { validateJobPayload } from "../src/lib/job-validation.js";

test("maps the sample CSV headers and supports quoted commas", () => {
  const [record] = parseJobsCsv(
    'title,company,location,summary,description,application_url,source_url\r\n' +
    '"Senior Developer","Payne, Roberts and Davis","Kigali, Rwanda","Short role summary.","Build, test, and ship.",https://example.org/apply,https://reliefweb.int/job/123\r\n',
  );

  assert.equal(record.row, 2);
  assert.equal(record.job.title, "Senior Developer");
  assert.equal(record.job.organization, "Payne, Roberts and Davis");
  assert.equal(record.job.source_name, "ReliefWeb");
  assert.equal(record.job.summary, "Short role summary.");
  assert.equal(record.job.description, "Build, test, and ship.");
  assert.equal(record.job.official_apply_url, "https://example.org/apply");
  assert.equal(record.job.source_url, "https://reliefweb.int/job/123");
});

test("imports descriptions from common job-description header names", () => {
  for (const header of ["Job Description", "job_description", "Full Job Description"]) {
    const [record] = parseJobsCsv(
      `title,company,location,${header},application_url,source_url\n` +
      "Developer,Example,Remote,Applications are open worldwide to all nationalities.,https://example.org/apply,https://devex.com/jobs/123\n",
    );

    assert.equal(record.job.description, "Applications are open worldwide to all nationalities.", header);
    assert.equal(record.job.source_name, "Devex", header);
  }
});

test("fills optional job fields and only rejects malformed CSV syntax", () => {
  const [record] = parseJobsCsv(
    "country code,description\nRW,Applications are open worldwide to all nationalities.",
    { defaultSourceName: "ReliefWeb" },
  );
  assert.equal(record.job.title, "Untitled opportunity (CSV row 2)");
  assert.equal(record.job.organization, "Organization not listed");
  assert.equal(record.job.location, "Rwanda");
  assert.equal(record.job.official_apply_url, null);
  assert.equal(record.job.source_url, null);
  assert.equal(record.job.source_name, "ReliefWeb");

  assert.throws(
    () => parseJobsCsv('title,company,location,application_url\n"Role,Acme,Remote,https://example.org'),
    /unclosed quoted field/,
  );
});

test("requires a recognized provider when the CSV has no source URL or source column", () => {
  const [record] = parseJobsCsv(
    "job title,job location,description\n" +
    "Coordinator,Kigali Rwanda,Coordinate the Rwanda project.",
  );
  assert.match(record.error, /select a provider|recognized source column/i);
});

test("detects Rwanda from a structured duty-station field in the description", () => {
  const [record] = parseJobsCsv(
    "role,description,application link\n" +
    "Programme Officer,\"Duty station: Kigali, Rwanda. Manage local programmes.\",https://example.org/apply",
    { defaultSourceName: "ReliefWeb" },
  );
  assert.equal(record.job.location, "Kigali, Rwanda");
  assert.equal(record.job.source_name, "ReliefWeb");
});

test("imports Rwanda rows and skips other countries in a mixed-country CSV", () => {
  const records = parseJobsCsv(
    "Job Title,Company Name,Country of Work,Apply URL,Source,Description\n" +
    'Program Officer,Example NGO,Rwanda,https://example.org/rw,Impactpool,"Applications are open worldwide to all nationalities."\n' +
    'Program Officer,Example NGO,Kenya,https://example.org/ke,Impactpool,"Applications are open worldwide to all nationalities."\n' +
    'Remote Analyst,Example NGO,"Rwanda | Kenya",https://example.org/remote,Impactpool,"Remote role available in listed countries."',
  );

  assert.equal(records[0].job.country_code, "RW");
  assert.equal(records[0].job.source_name, "Impactpool");
  assert.equal(records[1].skipped, true);
  assert.match(records[1].skipReason, /country is not Rwanda/i);
  assert.equal(records[2].job.title, "Remote Analyst");
});

test("maps Impactpool scraper exports without reusing the search URL as a job listing", () => {
  const records = parseJobsCsv(
    "web_scraper_order,web_scraper_start_url,data,data2,data3,data4,data5,data6,image\r\n" +
    '1,https://www.impactpool.org/search?q=rwanda,"Country Director, Rwanda",,CBM - Christian Blind Mission,Rwanda,,Executive,\r\n' +
    '2,https://www.impactpool.org/search?q=rwanda,"Country Director, DR Congo",,NRC - Norwegian Refugee Council,Goma,,12,\r\n',
  );

  assert.equal(records[0].title, "Country Director, Rwanda");
  assert.equal(records[0].job.title, "Country Director, Rwanda");
  assert.equal(records[0].job.organization, "CBM - Christian Blind Mission");
  assert.equal(records[0].job.location, "Rwanda");
  assert.equal(records[0].job.country_code, "RW");
  assert.equal(records[0].job.seniority_level, "Executive / Country leadership");
  assert.equal(records[0].job.source_name, "Impactpool");
  assert.equal(records[0].job.source_url, null);
  assert.equal(records[0].eligibilityStatus, "rwanda_based");
  assert.match(records[0].eligibilityReason, /job location identifies/i);
  assert.equal(records[0].reviewReasons.includes("Full job description is missing."), true);
  assert.equal(records[0].reviewReasons.includes("Direct job listing URL is missing."), true);
  assert.equal(records[0].reviewReasons.includes("Official application URL is missing."), true);
  assert.deepEqual(validateJobPayload(records[0].job, { allowMissingApplyUrl: true }).errors, []);
  assert.equal(records[1].title, "Country Director, DR Congo");
  assert.equal(records[1].skipped, true);
});

test("reports rows whose column count does not match the header", () => {
  const [record] = parseJobsCsv(
    "title,company,location,application_url,source_url\nRole,Acme,Kigali Rwanda,https://example.org,https://reliefweb.int/jobs/1,extra",
  );
  assert.equal(record.row, 2);
  assert.match(record.error, /Expected 5 columns but found 6/);
});

test("rejects unsupported sources and jobs without Rwanda eligibility", () => {
  const [unsupportedSource] = parseJobsCsv(
    "title,company,location,application_url,source_url\n" +
    "Developer,Example,Kigali Rwanda,https://example.org/apply,https://example.org/jobs/1\n",
  );
  assert.match(unsupportedSource.error, /ReliefWeb, Impactpool, Devex, or Unstop/);

  const [otherCountry] = parseJobsCsv(
    "title,company,location,application_url,source_url\n" +
    "Developer,Example,Kampala Uganda,https://example.org/apply,https://unstop.com/jobs/1\n",
  );
  assert.equal(otherCountry.skipped, true);
});

test("accepts Rwanda country codes and rejects a provider name that conflicts with its URL", () => {
  const [rwandaJob] = parseJobsCsv(
    "title,company,location,country code,application_url,source_url\n" +
    "Developer,Example,East Africa,RW,https://example.org/apply,https://careers.impactpool.org/jobs/1\n",
  );
  assert.equal(rwandaJob.job.source_name, "Impactpool");
  assert.equal(rwandaJob.job.country_code, "RW");

  const [mismatchedSource] = parseJobsCsv(
    "title,company,location,source,application_url,source_url\n" +
    "Developer,Example,Kigali Rwanda,Devex,https://example.org/apply,https://unstop.com/jobs/1\n",
  );
  assert.match(mismatchedSource.error, /does not match/);
});
