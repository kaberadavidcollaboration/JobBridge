import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchReliefWebRssJobs,
  normalizeReliefWebRssJob,
  parseReliefWebRss,
} from "../src/ingestion/reliefweb-rss.js";

const feed = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <item>
    <title>Programme Officer &amp; Coordinator</title>
    <link>https://reliefweb.int/job/123/programme-officer</link>
    <guid isPermaLink="true">https://reliefweb.int/job/123/programme-officer</guid>
    <pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate>
    <description>&lt;div class="tag country"&gt;Country: Rwanda&lt;/div&gt;&lt;div class="tag source"&gt;Organization: Example Organization&lt;/div&gt;&lt;div class="date closing"&gt;Closing date: 10 Jan 2027&lt;/div&gt;&lt;a href="https://example.org/apply"&gt;Apply now&lt;/a&gt;</description>
  </item>
  <item>
    <title>Programme Officer, Uganda</title>
    <link>https://reliefweb.int/job/456/programme-officer-uganda</link>
    <guid>https://reliefweb.int/job/456/programme-officer-uganda</guid>
    <description>&lt;div class="tag country"&gt;Country: Uganda&lt;/div&gt;</description>
  </item>
  <item>
    <title>Global Programme Specialist</title>
    <link>https://reliefweb.int/job/789/global-programme-specialist</link>
    <guid>https://reliefweb.int/job/789/global-programme-specialist</guid>
  </item>
</channel></rss>`;

test("parses RSS listings from multiple countries", () => {
  const jobs = parseReliefWebRss(feed);
  assert.equal(jobs.length, 3);
  assert.equal(jobs[0].title, "Programme Officer & Coordinator");
  assert.equal(jobs[1].title, "Programme Officer, Uganda");
  assert.equal(jobs[2].title, "Global Programme Specialist");
});

test("normalizes a Rwanda RSS listing with source attribution and application link", () => {
  const job = normalizeReliefWebRssJob(parseReliefWebRss(feed)[0]);
  assert.equal(job.source_name, "ReliefWeb RSS");
  assert.equal(job.external_id, "123");
  assert.equal(job.organization, "Example Organization");
  assert.equal(job.location, "Rwanda");
  assert.equal(job.official_apply_url, "https://example.org/apply");
  assert.equal(job.source_url, "https://reliefweb.int/job/123/programme-officer");
  assert.equal(job.status, "draft");
  assert.equal(job.summary, "Job listing published by Example Organization via ReliefWeb. See the linked source for details.");
  assert.ok(job.description.includes("Country: Rwanda\nOrganization: Example Organization"));
});

test("attaches safe page image URLs and ignores non-HTTPS image URLs", async () => {
  const withImage = await fetchReliefWebRssJobs({
    fetchFeed: async () => ({
      xml: feed,
      imageUrls: {
        "https://reliefweb.int/job/123/programme-officer": "https://reliefweb.int/sites/default/files/image.jpg",
        "https://reliefweb.int/job/456/programme-officer-uganda": "http://example.org/image.jpg",
      },
    }),
  });
  assert.equal(
    normalizeReliefWebRssJob(withImage[0]).image_url,
    "https://reliefweb.int/sites/default/files/image.jpg",
  );
  assert.equal(normalizeReliefWebRssJob(withImage[1]).image_url, null);
});

test("normalizes jobs outside Rwanda using the feed country as their location", () => {
  const job = normalizeReliefWebRssJob(parseReliefWebRss(feed)[1]);
  assert.equal(job.location, "Uganda");
  assert.equal(job.location_type, "Uganda");
});

test("keeps worldwide listings even when the feed omits country metadata", () => {
  const job = normalizeReliefWebRssJob(parseReliefWebRss(feed)[2]);
  assert.equal(job.location, "International");
  assert.equal(job.location_type, "International");
});

test("uses the source page when the feed has no explicit application link", () => {
  const item = parseReliefWebRss(feed)[0];
  item.description = '<div class="tag country">Country: Rwanda</div>';
  assert.equal(
    normalizeReliefWebRssJob(item).official_apply_url,
    item.link,
  );
});

test("rejects malformed RSS and retries transient feed failures", async () => {
  assert.throws(() => parseReliefWebRss("<html></html>"), /invalid jobs RSS feed/i);

  let attempts = 0;
  const jobs = await fetchReliefWebRssJobs({
    fetchFeed: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary error");
      return feed;
    },
    sleepImpl: async () => {},
  });
  assert.equal(attempts, 2);
  assert.equal(jobs.length, 3);
});
