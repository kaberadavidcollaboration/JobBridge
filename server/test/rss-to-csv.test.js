import assert from "node:assert/strict";
import test from "node:test";
import { generateRwandaCsvFromFeeds } from "../src/ingestion/rss-to-csv.js";

test("generates an import-ready CSV from Rwanda-eligible provider RSS entries", async () => {
  let fetchedUrl;
  let fetchOptions;
  const result = await generateRwandaCsvFromFeeds(
    { ReliefWeb: "https://reliefweb.int/jobs/rss.xml" },
    {
      fetchImpl: async (url, options) => {
        fetchedUrl = url;
        fetchOptions = options;
        return new Response("<rss />");
      },
      parserImpl: {
        async parseString() {
          return {
            items: [
              {
                title: "Programme Officer",
                link: "https://reliefweb.int/job/123",
                company: "Example NGO",
                location: "Kigali, Rwanda",
                applyUrl: "https://example.org/careers/123",
                description: "Coordinate the Rwanda programme.",
              },
              {
                title: "Kampala Coordinator",
                link: "https://reliefweb.int/job/456",
                company: "Example NGO",
                location: "Kampala, Uganda",
                applyUrl: "https://example.org/careers/456",
                description: "Coordinate the Uganda programme.",
              },
              {
                title: "Rwanda Analyst",
                link: "https://reliefweb.int/job/789",
                company: "Example NGO",
                location: "Kigali, Rwanda",
                description: "Analyze Rwanda programme data.",
              },
            ],
          };
        },
      },
    },
  );

  assert.equal(fetchedUrl, "https://reliefweb.int/jobs/rss.xml");
  assert.equal(fetchOptions.redirect, "error");
  assert.equal(result.exported, 1);
  assert.equal(result.skipped, 2);
  assert.match(result.csv, /Programme Officer/);
  assert.match(result.csv, /https:\/\/example\.org\/careers\/123/);
  assert.match(result.csv, /"RW"/);
  assert.doesNotMatch(result.csv, /Kampala Coordinator|Rwanda Analyst/);
});

test("does not fetch an RSS URL outside the matching approved provider domain", async () => {
  let fetchCount = 0;
  const result = await generateRwandaCsvFromFeeds(
    { Devex: "https://example.org/rss.xml" },
    { fetchImpl: async () => { fetchCount += 1; } },
  );

  assert.equal(fetchCount, 0);
  assert.equal(result.exported, 0);
  assert.match(result.results[0].error, /Devex domain/);
});

test("requires at least one configured provider feed", async () => {
  await assert.rejects(
    generateRwandaCsvFromFeeds({ ReliefWeb: "", Devex: "" }),
    /Enter at least one RSS feed URL/,
  );
});
