import assert from "node:assert/strict";
import test from "node:test";
import { fetchRwandaReliefWebJobs, normalizeReliefWebJob } from "../src/ingestion/reliefweb.js";

const sourceJob = {
  id: 123,
  fields: {
    title: "Programme Officer",
    url: "https://reliefweb.int/node/123",
    country: [{ name: "Rwanda", iso3: "RWA" }],
    city: [{ name: "Kigali" }],
    source: [{ name: "Example Organization" }],
    date: { created: "2026-12-01T10:00:00Z", closing: "2027-01-01T00:00:00Z" },
    "how_to_apply-html": '<p>Apply online: <a href="https://example.org/careers">Apply here</a></p>',
  },
};

test("normalizes Rwanda jobs with an explicit HTTPS application link as drafts", () => {
  const job = normalizeReliefWebJob(sourceJob);
  assert.equal(job.source_name, "ReliefWeb API");
  assert.equal(job.external_id, "123");
  assert.equal(job.organization, "Example Organization");
  assert.equal(job.location_type, "Kigali");
  assert.equal(job.official_apply_url, "https://example.org/careers");
  assert.equal(job.status, "draft");
  assert.ok(job.summary.includes("ReliefWeb"));
});

test("skips non-Rwanda listings and listings without a verifiable application link", () => {
  assert.equal(normalizeReliefWebJob({
    ...sourceJob,
    fields: { ...sourceJob.fields, country: [{ name: "Uganda", iso3: "UGA" }] },
  }), null);
  assert.equal(normalizeReliefWebJob({
    ...sourceJob,
    fields: { ...sourceJob.fields, "how_to_apply-html": "<p>Send your CV by email.</p>" },
  }), null);
});

test("requires ReliefWeb appname approval before making a request", async () => {
  await assert.rejects(
    fetchRwandaReliefWebJobs({ appname: " " }),
    /RELIEFWEB_APPNAME must contain the appname approved by ReliefWeb/,
  );
});

test("queries only Rwanda through the official API and passes the approved appname", async () => {
  let requestUrl;
  let requestBody;
  const jobs = await fetchRwandaReliefWebJobs({
    appname: "approved-jobbridge",
    fetchImpl: async (url, options) => {
      requestUrl = new URL(url);
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ data: [sourceJob], count: 1, totalCount: 1 }),
      };
    },
  });

  assert.equal(requestUrl.origin + requestUrl.pathname, "https://api.reliefweb.int/v2/jobs");
  assert.equal(requestUrl.searchParams.get("appname"), "approved-jobbridge");
  assert.deepEqual(requestBody.filter, { field: "country.name.exact", value: "Rwanda" });
  assert.deepEqual(jobs, [sourceJob]);
});

test("fetches multiple pages of Rwanda jobs using the correct offsets", async () => {
  const firstPage = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
  }));

  const secondPage = [{ id: 101 }];

  const offsets = [];

  const jobs = await fetchRwandaReliefWebJobs({
    appname: "approved-jobbridge",
    fetchImpl: async (url, options) => {
      const body = JSON.parse(options.body);
      offsets.push(body.offset);

      return {
        ok: true,
        json: async () => ({
          data: body.offset === 0 ? firstPage : secondPage,
          totalCount: 101,
        }),
      };
    },
  });

  assert.deepEqual(offsets, [0, 100]);
  assert.equal(jobs.length, 101);
});
test("retries temporary ReliefWeb API failures", async () => {
  let attempts = 0;

  const jobs = await fetchRwandaReliefWebJobs({
    appname: "approved-jobbridge",
    fetchImpl: async () => {
      attempts += 1;

      if (attempts === 1) {
        return {
          ok: false,
          status: 503,
        };
      }

      return {
        ok: true,
        json: async () => ({
          data: [sourceJob],
          totalCount: 1,
        }),
      };
    },
  });

  assert.equal(attempts, 2);
  assert.deepEqual(jobs, [sourceJob]);
});

test("does not retry permanent ReliefWeb API errors", async () => {
  let attempts = 0;

  await assert.rejects(
    fetchRwandaReliefWebJobs({
      appname: "approved-jobbridge",
      fetchImpl: async () => {
        attempts += 1;
        return {
          ok: false,
          status: 400,
        };
      },
      sleepImpl: async () => {},
    }),
    /HTTP 400/,
  );

  assert.equal(attempts, 1);
});