import assert from "node:assert/strict";
import test from "node:test";
import { reliefWebAdapter } from "../src/ingestion/adapters/reliefweb.js";
import { rssAdapter } from "../src/ingestion/adapters/rss.js";
import { sources, weWorkRemotelySources } from "../src/ingestion/sources.js";

const rss = "<rss><channel><item /></channel></rss>";
const parsedFeed = {
  items: [
    {
      title: "<b>Rwanda Officer</b>",
      link: "https://reliefweb.int/job/123",
      pubDate: "Tue, 01 Dec 2026 10:00:00 +0000",
      isoDate: "2026-12-01T10:00:00.000Z",
      description: "<div>Country: Rwanda</div><div>Organization: Acme</div>",
      categories: [],
    },
    {
      title: "Uganda Officer",
      link: "https://reliefweb.int/job/456",
      description: "<div>Country: Uganda</div>",
      categories: [],
    },
  ],
};

const parserImpl = {
  async parseString(xml) {
    assert.equal(xml, rss);
    return parsedFeed;
  },
};

test("RSS adapter returns the common job shape and removes HTML", async () => {
  const jobs = await rssAdapter({
    url: "https://feed.example/jobs.xml",
    source: { name: "Example source" },
    signal: new AbortController().signal,
    fetchImpl: async () => new Response(rss),
    parserImpl,
  });

  assert.equal(jobs.length, 2);
  assert.equal(jobs[0].title, "Rwanda Officer");
  assert.equal(jobs[0].url, "https://reliefweb.int/job/123");
  assert.equal(jobs[0].location, "Rwanda");
  assert.equal(jobs[0].postedAt, "2026-12-01T10:00:00.000Z");
  assert.equal(jobs[0].company, "Acme");
});

test("ReliefWeb adapter keeps only Rwanda listings", async () => {
  const jobs = await reliefWebAdapter({
    url: "https://feed.example/reliefweb.xml",
    source: { name: "ReliefWeb" },
    signal: new AbortController().signal,
    fetchImpl: async () => new Response(rss),
    parserImpl,
  });

  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].location, "Rwanda");
});

test("the dashboard WWR source group contains only the 11 WWR feeds", () => {
  assert.equal(weWorkRemotelySources.length, 11);
  assert.ok(weWorkRemotelySources.every((source) =>
    source.name.startsWith("We Work Remotely -") && source.adapter === rssAdapter,
  ));
  assert.ok(sources.some((source) => source.name === "ReliefWeb"));
  assert.ok(sources.some((source) => source.name === "Jobicy"));
  assert.ok(sources.some((source) => source.name === "Himalayas"));
  assert.ok(weWorkRemotelySources.every((source) =>
    !["ReliefWeb", "Jobicy", "Himalayas"].includes(source.name),
  ));
});
