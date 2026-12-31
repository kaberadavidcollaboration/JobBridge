import assert from "node:assert/strict";
import test from "node:test";

import { reliefWebRssAdapter } from "../src/ingestion/adapters/reliefweb-rss.js";
import { parseRssXml } from "../src/ingestion/adapters/rss.js";
import { rssAdapter } from "../src/ingestion/adapters/rss.js";
import { sources } from "../src/ingestion/sources.js";

const rss = "<rss><channel><item /></channel></rss>";

test("RSS adapter returns the common job shape and removes HTML", async () => {
  const jobs = await rssAdapter({
    url: "https://feed.example/jobs.xml",
    source: { name: "Example source" },
    signal: new AbortController().signal,
    fetchImpl: async () => new Response(rss),
    parserImpl: {
      async parseString(xml) {
        assert.equal(xml, rss);
        return {
          items: [{
            title: "<b>Rwanda Officer</b>",
            link: "https://example.org/job/123",
            description: "<div>Country: Rwanda</div><div>Organization: Acme</div>",
            categories: [],
          }],
        };
      },
    },
  });

  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].title, "Rwanda Officer");
  assert.equal(jobs[0].url, "https://example.org/job/123");
  assert.equal(jobs[0].location, "Rwanda");
  assert.equal(jobs[0].company, "Acme");
});

test("RSS adapter identifies itself with RSS Accept headers", async () => {
  let fetchOptions;
  const jobs = await rssAdapter({
    url: "https://feed.example/jobs.xml",
    source: { name: "Example source" },
    signal: new AbortController().signal,
    fetchImpl: async (_url, options) => {
      fetchOptions = options;
      return new Response(rss);
    },
    parserImpl: {
      async parseString() {
        return { items: [] };
      },
    },
  });

  assert.equal(
    fetchOptions.headers.Accept,
    "application/rss+xml, application/atom+xml, application/xml, text/xml",
  );
  assert.equal(fetchOptions.headers["User-Agent"], "JobBridgePublicFeedImporter/1.0");
  assert.deepEqual(jobs, []);
});

test("RSS adapter reports provider bot-block errors without retrying", async () => {
  let fetchCount = 0;
  await assert.rejects(
    rssAdapter({
      url: "https://feed.example/jobs.xml",
      source: { name: "Example source" },
      signal: new AbortController().signal,
      fetchImpl: async () => {
        fetchCount += 1;
        return new Response(
          JSON.stringify({ error: "Blocked due to bot activity." }),
          { status: 406, headers: { "Content-Type": "application/json" } },
        );
      },
    }),
    /HTTP 406: Blocked due to bot activity/,
  );
  assert.equal(fetchCount, 1);
});

test("ReliefWeb public RSS keeps Rwanda-based and explicitly eligible jobs", async () => {
  const jobs = await reliefWebRssAdapter({
    url: "https://reliefweb.int/jobs/rss.xml",
    source: { name: "ReliefWeb" },
    signal: new AbortController().signal,
    fetchImpl: async () => new Response(rss),
    parserImpl: {
      async parseString() {
        return {
          items: [
            {
              title: "Kigali Programme Officer",
              link: "https://reliefweb.int/job/123",
              description: "<div>Location: Kigali, Rwanda</div><div>Organization: Example</div>",
            },
            {
              title: "Worldwide Remote Advisor",
              link: "https://reliefweb.int/job/456",
              location: "Remote",
              description: "Applications are open worldwide to all nationalities.",
            },
            {
              title: "Kampala Coordinator",
              link: "https://reliefweb.int/job/789",
              description: "<div>Location: Kampala, Uganda</div>",
            },
          ],
        };
      },
    },
  });

  assert.deepEqual(jobs.map((job) => job.title), [
    "Kigali Programme Officer",
    "Worldwide Remote Advisor",
  ]);
  assert.equal(jobs[0].countryCode, "RWA");
  assert.equal(jobs[1].countryCode, undefined);
});

test("parses an uploaded RSS/XML file into the common job shape", async () => {
  const jobs = await parseRssXml(
    "<rss />",
    { name: "ReliefWeb" },
    {
      parseString: async () => ({
        items: [{
          title: "Programme Officer",
          link: "https://reliefweb.int/jobs/123",
          description: "Location: Kigali",
          categories: ["Rwanda"],
        }],
      }),
    },
  );

  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].title, "Programme Officer");
  assert.equal(jobs[0].url, "https://reliefweb.int/jobs/123");
  assert.equal(jobs[0].location, "Kigali");
});

test("the source registry enables only ReliefWeb automatic syncing", () => {
  assert.deepEqual(
    sources.map((source) => source.name),
    ["ReliefWeb", "Devex", "Impactpool", "Unstop"],
  );
  assert.equal(sources.filter((source) => source.enabled).length, 1);

  for (const source of sources.slice(1)) {
    assert.equal(source.enabled, false);
    assert.ok(source.reason);
  }

  assert.equal(sources[0].enabled, true);
  assert.equal(sources[0].url, "https://reliefweb.int/jobs/rss.xml");
});

test("the source registry excludes the non-Rwanda We Work Remotely feed", () => {
  assert.equal(
    sources.some((source) => /we work remotely/i.test(source.name)),
    false,
  );
});
