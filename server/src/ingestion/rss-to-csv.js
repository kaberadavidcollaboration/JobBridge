import { getApprovedProviderByName, getApprovedProviderFromUrl } from "./approved-providers.js";
import { assessRwandaEligibility } from "./rwanda-eligibility.js";
import { rssAdapter } from "./adapters/rss.js";

const MAX_CSV_BYTES = 500_000;
const MAX_CSV_ROWS = 100;
const FEED_TIMEOUT_MS = 15_000;
const csvColumns = [
  "title",
  "organization",
  "location",
  "application_url",
  "source_url",
  "source",
  "country code",
  "description",
];
const csvHeader = `\uFEFF${csvColumns.join(",")}\r\n`;

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function toCsvRow(job, source) {
  const sourceUrl = String(job.url || "").trim();
  const applyUrl = String(job.applyUrl || "").trim();
  const description = String(job.description || "").trim();
  const provider = getApprovedProviderFromUrl(sourceUrl);
  const eligibility = assessRwandaEligibility(job);
  if (
    !provider ||
    provider.name !== source.name ||
    eligibility.status === "unconfirmed" ||
    !job.title?.trim() ||
    !job.company?.trim() ||
    !job.location?.trim() ||
    !description ||
    !isHttpsUrl(applyUrl)
  ) {
    return null;
  }

  const values = [
    job.title,
    job.company,
    job.location,
    applyUrl,
    sourceUrl,
    source.name,
    eligibility.status === "rwanda_based" ? "RW" : "",
    description,
  ];
  return values.map(csvCell).join(",");
}

export async function generateRwandaCsvFromFeeds(
  feeds,
  { fetchImpl = fetch, parserImpl } = {},
) {
  if (!feeds || typeof feeds !== "object" || Array.isArray(feeds)) {
    throw new Error("Provide RSS feed URLs for one or more approved providers.");
  }

  const requestedFeeds = Object.entries(feeds)
    .map(([sourceName, value]) => ({
      source: getApprovedProviderByName(sourceName),
      sourceName,
      url: typeof value === "string" ? value.trim() : "",
    }));
  if (requestedFeeds.some(({ source }) => !source)) {
    throw new Error("Only ReliefWeb, Impactpool, Devex, and Unstop feed URLs are allowed.");
  }
  const configuredFeeds = requestedFeeds.filter(({ url }) => url);
  if (!configuredFeeds.length) {
    throw new Error("Enter at least one RSS feed URL.");
  }

  const csvRows = [];
  const results = [];

  for (const { source, url } of configuredFeeds) {
    const result = { source: source.name, found: 0, exported: 0, skipped: 0 };
    try {
      const feedProvider = getApprovedProviderFromUrl(url);
      if (!feedProvider || feedProvider.name !== source.name) {
        throw new Error(`Feed URL must use HTTPS on the ${source.name} domain.`);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
      let jobs;
      try {
        jobs = await rssAdapter({
          url,
          source,
          signal: controller.signal,
          fetchImpl,
          ...(parserImpl ? { parserImpl } : {}),
        });
      } finally {
        clearTimeout(timeout);
      }

      result.found = jobs.length;
      for (const job of jobs) {
        const row = toCsvRow(job, source);
        if (!row) {
          result.skipped += 1;
          continue;
        }
        if (csvRows.length >= MAX_CSV_ROWS) {
          result.skipped += 1;
          continue;
        }

        const nextCsv = `${csvHeader}${[...csvRows, row].join("\r\n")}\r\n`;
        if (Buffer.byteLength(nextCsv, "utf8") > MAX_CSV_BYTES) {
          result.skipped += 1;
          continue;
        }
        csvRows.push(row);
        result.exported += 1;
      }
    } catch (error) {
      result.error = error.message;
    }
    results.push(result);
  }

  return {
    csv: csvRows.length ? `${csvHeader}${csvRows.join("\r\n")}\r\n` : csvHeader,
    exported: csvRows.length,
    skipped: results.reduce((total, result) => total + result.skipped, 0),
    results,
  };
}
