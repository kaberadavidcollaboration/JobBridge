import assert from "node:assert/strict";
import test from "node:test";
import { runEngine } from "../src/ingestion/engine.js";

function silentLogger() {
  return { info() {}, warn() {}, error() {} };
}

test("validates, strips HTML, and deduplicates source URLs before upsert", async () => {
  let insertedJobs;
  const result = await runEngine({
    sources: [{
      name: "Example source",
      enabled: true,
      url: "https://feed.example/jobs.xml",
      adapter: async () => [
        {
          title: "<b>Engineer</b>",
          company: "<i>Acme</i>",
          location: "Remote",
          url: "https://jobs.example/1",
          postedAt: "2026-12-01T10:00:00Z",
        },
        {
          title: "Duplicate",
          company: "Acme",
          location: "Remote",
          url: "https://JOBS.example/1",
        },
        { title: "<b> </b>", url: "https://jobs.example/invalid" },
        { title: "No URL" },
      ],
    }],
    db: {
      async upsertJobs(jobs) {
        insertedJobs = jobs;
        return jobs.length;
      },
    },
    logger: silentLogger(),
    sourceDelayMs: 0,
  });

  assert.equal(insertedJobs.length, 1);
  assert.equal(insertedJobs[0].title, "Engineer");
  assert.equal(insertedJobs[0].company, "Acme");
  assert.equal(insertedJobs[0].sourceName, "Example source");
  assert.equal(insertedJobs[0].originalUrl, "https://jobs.example/1");
  assert.deepEqual(result.results[0], {
    source: "Example source",
    found: 4,
    new: 1,
    failed: 2,
  });
});

test("retries a source three times and continues after it fails", async () => {
  let attempts = 0;
  const visited = [];
  const result = await runEngine({
    sources: [
      {
        name: "Unavailable",
        enabled: true,
        url: "https://unavailable.example/feed",
        adapter: async () => {
          attempts += 1;
          throw new Error("offline");
        },
      },
      {
        name: "Available",
        enabled: true,
        url: "https://available.example/feed",
        adapter: async () => [{
          title: "Designer",
          company: "Example",
          location: "Remote",
          url: "https://available.example/jobs/1",
        }],
      },
    ],
    db: {
      async upsertJobs(jobs) {
        visited.push(...jobs);
        return jobs.length;
      },
    },
    logger: silentLogger(),
    sleep: async () => {},
    sourceDelayMs: 0,
  });

  assert.equal(attempts, 4);
  assert.equal(visited.length, 1);
  assert.equal(result.results[0].failed, 1);
  assert.equal(result.results[1].new, 1);
});

test("times out a hung adapter and reports the failed source", async () => {
  const result = await runEngine({
    sources: [{
      name: "Hung",
      enabled: true,
      url: "https://hung.example/feed",
      adapter: () => new Promise(() => {}),
    }],
    db: { async upsertJobs() { return 0; } },
    logger: silentLogger(),
    sleep: async () => {},
    timeoutMs: 5,
    sourceDelayMs: 0,
  });

  assert.equal(result.results[0].failed, 1);
  assert.match(result.results[0].error, /timed out/i);
});

test("skips disabled sources without calling their adapters", async () => {
  let disabledAdapterCalls = 0;
  let enabledAdapterCalls = 0;
  let insertedJobs = [];

  const result = await runEngine({
    sources: [
      {
        name: "Disabled source",
        enabled: false,
        url: "",
        adapter: async () => {
          disabledAdapterCalls += 1;
          throw new Error("Disabled adapter must never run.");
        },
      },
      {
        name: "Enabled source",
        enabled: true,
        url: "https://enabled.example/jobs",
        adapter: async () => {
          enabledAdapterCalls += 1;
          return [{
            title: "Rwanda Developer",
            company: "Example",
            location: "Kigali, Rwanda",
            url: "https://enabled.example/jobs/1",
          }];
        },
      },
    ],
    db: {
      async upsertJobs(jobs) {
        insertedJobs = jobs;
        return jobs.length;
      },
    },
    logger: silentLogger(),
    sourceDelayMs: 0,
  });

  assert.equal(disabledAdapterCalls, 0);
  assert.equal(enabledAdapterCalls, 1);
  assert.equal(insertedJobs.length, 1);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].source, "Enabled source");
  assert.equal(result.results[0].new, 1);
  assert.equal(result.failed, 0);
});
