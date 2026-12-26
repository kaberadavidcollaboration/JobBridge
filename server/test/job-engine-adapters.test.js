import assert from "node:assert/strict";
import test from "node:test";

import { reliefWebRssAdapter } from "../src/ingestion/adapters/reliefweb-rss.js";
import { rssAdapter } from "../src/ingestion/adapters/rss.js";
import {
  sources,
  weWorkRemotelySources,
} from "../src/ingestion/sources.js";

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

test("the source registry enables ReliefWeb RSS and leaves unconfigured providers disabled", () => {
  assert.deepEqual(
    sources.map((source) => source.name),
    ["ReliefWeb", "Devex", "Impactpool", "Unstop"],
  );
  assert.deepEqual(
    sources.filter((source) => source.enabled).map((source) => source.name),
    ["ReliefWeb"],
  );
  assert.equal(sources[0].adapter, reliefWebRssAdapter);
  assert.equal(sources[0].url, "https://reliefweb.int/jobs/rss.xml");

  for (const source of sources.slice(1)) {
    assert.equal(source.enabled, false);
    assert.ok(source.reason);
  }
});

test("the legacy dashboard WWR source group remains available", () => {
  assert.equal(weWorkRemotelySources.length, 11);

  assert.ok(weWorkRemotelySources.every((source) =>
    source.name.startsWith("We Work Remotely -") &&
    source.adapter === rssAdapter &&
    source.enabled === true,
  ));
});
