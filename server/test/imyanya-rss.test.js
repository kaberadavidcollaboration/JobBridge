import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchImyanyaRssJobs,
  normalizeImyanyaRssJob,
  parseImyanyaRss,
} from "../src/ingestion/imyanya-rss.js";

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0"><channel>
  <title>Jobs by Career in Rwanda | Imyanya</title>
  <item>
    <title><![CDATA[• Human Capital &amp; Social Development Officer]]></title>
    <link>https://imyanya.rw/viec-lam/human-capital-officer</link>
    <guid isPermaLink="false">imyanya-001</guid>
    <pubDate>Tue, 15 Dec 2026 15:00:00 GMT</pubDate>
    <dc:creator><![CDATA[imyanya.rw]]></dc:creator>
  </item>
  <item>
    <title><![CDATA[Scholarship Opportunities]]></title>
    <link>https://imyanya.rw/viec-lam/scholarship-opportunities</link>
    <guid>imyanya-002</guid>
  </item>
</channel></rss>`;

test("parses all RSS items, including namespaced item metadata", () => {
  const items = parseImyanyaRss(feed);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, "• Human Capital & Social Development Officer");
  assert.equal(items[1].title, "Scholarship Opportunities");
});

test("normalizes an Imyanya item as a Rwanda draft linked to the source", () => {
  const job = normalizeImyanyaRssJob(parseImyanyaRss(feed)[0]);
  assert.equal(job.source_name, "Imyanya RSS");
  assert.equal(job.external_id, "imyanya-001");
  assert.equal(job.title, "Human Capital & Social Development Officer");
  assert.equal(job.organization, "Imyanya listing");
  assert.equal(job.location, "Rwanda");
  assert.equal(job.category, "Opportunity");
  assert.equal(job.official_apply_url, "https://imyanya.rw/viec-lam/human-capital-officer");
  assert.equal(job.source_url, job.official_apply_url);
  assert.equal(job.status, "draft");
  assert.equal(job.description, null);
});

test("rejects links outside Imyanya job listing pages", () => {
  assert.equal(normalizeImyanyaRssJob({
    title: "Not an Imyanya job",
    link: "https://example.com/viec-lam/job",
    guid: "external",
  }), null);
  assert.equal(normalizeImyanyaRssJob({
    title: "Not a job detail page",
    link: "https://imyanya.rw/api/jobs",
    guid: "api",
  }), null);
});

test("rejects malformed RSS and retries transient fetch failures", async () => {
  assert.throws(() => parseImyanyaRss("<html></html>"), /invalid RSS feed/i);

  let attempts = 0;
  const jobs = await fetchImyanyaRssJobs({
    fetchFeed: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary error");
      return feed;
    },
    sleepImpl: async () => {},
  });
  assert.equal(attempts, 2);
  assert.equal(jobs.length, 2);
});
