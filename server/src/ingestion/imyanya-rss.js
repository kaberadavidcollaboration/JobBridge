import { slugifyJob } from "../lib/job-validation.js";

const feedUrl = "https://rss.app/feeds/8vhSF4SlvYtWNCKI.xml";
const feedHost = "rss.app";
const imyanyaHost = "imyanya.rw";
const maxFeedBytes = 2 * 1024 * 1024;

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => {
      const point = parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : _match;
    })
    .replace(/&#(\d+);/g, (_match, code) => {
      const point = Number(code);
      return point <= 0x10ffff ? String.fromCodePoint(point) : _match;
    })
    .replace(/&(amp|lt|gt|quot|apos);/gi, (_match, entity) => ({
      amp: "&",
      lt: "<",
      gt: ">",
      quot: "\"",
      apos: "'",
    })[entity.toLowerCase()]);
}

function tagValues(xml, tagName) {
  const expression = new RegExp(
    `<(?:[A-Za-z][\\w.-]*:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[A-Za-z][\\w.-]*:)?${tagName}\\s*>`,
    "gi",
  );
  return [...xml.matchAll(expression)].map((match) => decodeXml(match[1]).trim());
}

function stripTags(value) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function extractFeedItems(xml) {
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)]
    .map(([_, itemXml]) => ({
      title: tagValues(itemXml, "title")[0] || "",
      link: tagValues(itemXml, "link")[0] || "",
      guid: tagValues(itemXml, "guid")[0] || "",
      pubDate: tagValues(itemXml, "pubDate")[0] || "",
    }));
}

export function parseImyanyaRss(xml) {
  if (typeof xml !== "string" || !/<rss\b/i.test(xml) || !/<channel\b/i.test(xml)) {
    const error = new Error("Imyanya returned an invalid RSS feed.");
    error.status = 502;
    throw error;
  }
  return extractFeedItems(xml);
}

async function fetchFeedXml(fetchImpl = fetch) {
  const response = await fetchImpl(feedUrl, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "User-Agent": "JobBridge RSS reader/1.0",
    },
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const error = new Error(`Imyanya RSS request failed (HTTP ${response.status}).`);
    error.status = [429, 500, 502, 503, 504].includes(response.status) ? 503 : 502;
    error.retryable = [429, 500, 502, 503, 504].includes(response.status);
    throw error;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!/xml|rss/i.test(contentType)) {
    const error = new Error("Imyanya did not return an XML RSS feed.");
    error.status = 502;
    throw error;
  }

  const content = Buffer.from(await response.arrayBuffer());
  if (content.length > maxFeedBytes) {
    const error = new Error("Imyanya RSS feed exceeded the 2 MB limit.");
    error.status = 502;
    throw error;
  }
  if (new URL(response.url || feedUrl).hostname !== feedHost) {
    const error = new Error("Imyanya RSS feed redirected outside its approved feed host.");
    error.status = 502;
    throw error;
  }
  return content.toString("utf8");
}

export function normalizeImyanyaRssJob(item) {
  if (!item || typeof item.title !== "string" || !item.title.trim()) return null;

  let sourceUrl;
  try {
    const url = new URL(item.link.trim());
    if (url.protocol !== "https:" || url.hostname !== imyanyaHost ||
        url.username || url.password || (url.port && url.port !== "443") ||
        !url.pathname.startsWith("/viec-lam/")) return null;
    sourceUrl = url.toString();
  } catch {
    return null;
  }

  const title = stripTags(item.title)
    .replace(/^[\s\u2022\u00b7\u25aa\u25e6-]+/, "")
    .trim()
    .slice(0, 180);
  if (!title) return null;

  const id = String(item.guid || sourceUrl).trim().slice(0, 255);
  const slugTitle = slugifyJob(title).slice(0, 130).replace(/-$/, "");
  const slugId = slugifyJob(id).slice(-36) || "listing";
  const postedDate = new Date(item.pubDate);

  return {
    slug: `${slugTitle}-imyanya-${slugId}`,
    source_name: "Imyanya RSS",
    external_id: id,
    dedup_hash: `imyanya-rss:${id}`,
    title,
    organization: "Imyanya listing",
    location: "Rwanda",
    location_type: "Rwanda",
    contract_type: "Not specified",
    category: "Opportunity",
    posted_at: item.pubDate && !Number.isNaN(postedDate.getTime())
      ? postedDate.toISOString()
      : new Date().toISOString(),
    deadline_at: null,
    summary: "View this Rwanda opportunity and its application details on Imyanya.",
    description: null,
    image_url: null,
    responsibilities: [],
    qualifications: [],
    official_apply_url: sourceUrl,
    source_url: sourceUrl,
    status: "draft",
  };
}

export async function fetchImyanyaRssJobs({
  fetchFeed = fetchFeedXml,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  maxAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error("maxAttempts must be an integer between 1 and 5.");
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const feedData = await fetchFeed();
      const xml = typeof feedData === "string" ? feedData : feedData?.xml;
      if (typeof xml !== "string") {
        throw new Error("Imyanya did not return valid RSS data.");
      }
      if (Buffer.byteLength(xml, "utf8") > maxFeedBytes) {
        const error = new Error("Imyanya RSS feed exceeded the 2 MB limit.");
        error.status = 502;
        throw error;
      }
      return parseImyanyaRss(xml);
    } catch (error) {
      if (error.status && !error.retryable) throw error;
      if (attempt === maxAttempts) {
        const finalError = new Error(
          `Imyanya RSS fetch failed after ${maxAttempts} attempts: ${error.message}`,
        );
        finalError.status = 502;
        throw finalError;
      }
      await sleepImpl(500 * attempt);
    }
  }

  return [];
}
