import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import { slugifyJob } from "../lib/job-validation.js";
import { fileURLToPath } from "node:url";

const execFile = promisify(execFileCallback);
const scraperPath = fileURLToPath(new URL("../../scripts/fetch_reliefweb_rss.py", import.meta.url));
const maxFeedBytes = 10 * 1024 * 1024;

async function fetchFeedData() {
  const python = process.platform === "win32" ? "python" : "python3";
  try {
    const { stdout } = await execFile(python, [scraperPath], {
      timeout: 180_000,
      maxBuffer: maxFeedBytes * 2,
      windowsHide: true,
    });
    return JSON.parse(stdout);
  } catch (error) {
    const details = error.stderr?.trim() || error.message;
    throw new Error(`Could not fetch ReliefWeb RSS feed and page images: ${details}`);
  }
}

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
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
    `<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}\\s*>`,
    "gi",
  );
  return [...xml.matchAll(expression)].map((match) => decodeXml(match[1]).trim());
}

function stripHtml(value) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function htmlToText(value) {
  return value
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, " ")
    .replace(/<\s*br\b[^>]*>/gi, "\n")
    .replace(/<\s*li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(?:p|div|ul|ol|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, "\"")
    .replace(/&ndash;|&mdash;/gi, "-")
    .replace(/&hellip;/gi, "...")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 20_000);
}

function httpsUrl(value, reliefWebOnly = false) {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return null;
    if (reliefWebOnly &&
        url.hostname !== "reliefweb.int" &&
        !url.hostname.endsWith(".reliefweb.int")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function getCountry(item) {
  const countryTag = item.description.match(
    /<div\b[^>]*\bclass=["'][^"']*\bcountry\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
  );
  if (countryTag) {
    const value = stripHtml(countryTag[1]).replace(/^Country:\s*/i, "").trim();
    if (value) return value;
  }

  const categoryCountry = (item.categories || []).find((category) =>
    /\b(?:rwanda|uganda|kenya|tanzania|burundi|dr congo|drc|international)\b/i.test(category),
  );
  if (categoryCountry) return stripHtml(categoryCountry);

  return null;
}

export function isRwandaReliefWebJob(item) {
  if (!item) return false;
  const country = getCountry(item);
  if (country) {
    return /^rwanda$/i.test(stripHtml(country).replace(/\s+/g, " ").trim());
  }

  const text = [
    item.title,
    item.description,
    ...(item.categories || []),
  ].filter(Boolean).join(" ");
  return /\bRwanda\b/i.test(stripHtml(text));
}

function labelValue(description, labelPattern) {
  const match = description.match(new RegExp(
    `\\b(?:${labelPattern}):\\s*([^<\\r\\n]+)`,
    "i",
  ));
  return match?.[1]?.trim() || null;
}

function extractApplicationUrl(description, fallbackUrl) {
  const anchors = /<a\b[^>]*href\s*=\s*(["'])(https:\/\/[^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchors.exec(description))) {
    const label = stripHtml(decodeXml(match[3]));
    if (/\b(apply|application|submit|recruit|career|vacanc|job)\b/i.test(label)) {
      return httpsUrl(match[2]);
    }
  }
  return fallbackUrl;
}

function parseItem(xml) {
  const categories = tagValues(xml, "category");
  return {
    title: tagValues(xml, "title")[0] || "",
    link: tagValues(xml, "link")[0] || "",
    guid: tagValues(xml, "guid")[0] || "",
    pubDate: tagValues(xml, "pubDate")[0] || "",
    author: tagValues(xml, "author")[0] || "",
    categories,
    description: tagValues(xml, "description")[0] || "",
  };
}

export function parseReliefWebRss(xml) {
  if (typeof xml !== "string" || !/<rss\b/i.test(xml) || !/<channel\b/i.test(xml)) {
    const error = new Error("ReliefWeb returned an invalid jobs RSS feed.");
    error.status = 502;
    throw error;
  }

  const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)]
    .map((match) => parseItem(match[1]));
  return items;
}

export function normalizeReliefWebRssJob(item) {
  if (!item || typeof item.title !== "string" || !item.title.trim()) return null;
  if (!isRwandaReliefWebJob(item)) return null;

  const sourceUrl = httpsUrl(item.link || item.guid, true);
  if (!sourceUrl) return null;

  const idMatch = sourceUrl.match(/\/job\/(\d+)(?:\/|$)/i);
  const id = idMatch?.[1] || item.guid || sourceUrl;
  const title = item.title.trim().slice(0, 180);
  const description = item.description || "";
  const country = (getCountry(item) || "International").slice(0, 100);
  const organization = (
    labelValue(description, "Organization") ||
    labelValue(description, "Source") ||
    item.author ||
    "ReliefWeb listing"
  ).slice(0, 180);
  const closingDate = labelValue(description, "Closing date");
  const deadline = closingDate ? new Date(closingDate) : null;
  const postedDate = new Date(item.pubDate);
  const slugTitle = slugifyJob(title).slice(0, 130).replace(/-$/, "");
  const slugId = slugifyJob(id).slice(-36) || "listing";

  return {
    slug: `${slugTitle}-reliefweb-${slugId}`,
    source_name: "ReliefWeb RSS",
    external_id: String(id),
    dedup_hash: `reliefweb-rss:${id}`,
    title,
    organization,
    location: country,
    location_type: country,
    contract_type: "Not specified",
    category: "Humanitarian",
    posted_at: Number.isNaN(postedDate.getTime()) ? new Date().toISOString() : postedDate.toISOString(),
    deadline_at: deadline && !Number.isNaN(deadline.getTime()) ? deadline.toISOString() : null,
    summary: "Review the role description and apply through the official listing.",
    description: htmlToText(description),
    image_url: httpsUrl(item.imageUrl),
    responsibilities: [],
    qualifications: [],
    official_apply_url: extractApplicationUrl(description, sourceUrl),
    source_url: sourceUrl,
    status: "draft",
  };
}

export async function fetchReliefWebRssJobs({
  fetchFeed = fetchFeedData,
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
        throw new Error("ReliefWeb did not return valid RSS data.");
      }
      if (Buffer.byteLength(xml, "utf8") > maxFeedBytes) {
        const error = new Error("ReliefWeb RSS feed exceeded the 10 MB limit.");
        error.status = 502;
        throw error;
      }
      const imageUrls = typeof feedData === "object" && feedData !== null &&
        feedData.imageUrls && typeof feedData.imageUrls === "object"
        ? feedData.imageUrls
        : {};
      return parseReliefWebRss(xml).map((item) => ({
        ...item,
        imageUrl: httpsUrl(imageUrls[item.link]),
      }));
    } catch (error) {
      if (error.status || attempt === maxAttempts) {
        if (error.status) throw error;
        const finalError = new Error(
          `ReliefWeb RSS fetch failed after ${maxAttempts} attempts: ${error.message}`,
        );
        finalError.status = 502;
        throw finalError;
      }
      await sleepImpl(500 * attempt);
    }
  }

  return [];
}
