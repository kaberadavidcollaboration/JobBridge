import { slugifyJob } from "../lib/job-validation.js";

const endpoint = "https://api.reliefweb.int/v2/jobs";
const pageSize = 100;
const maxPages = 5;

function asItems(value) {
  if (Array.isArray(value)) return value;
  return value == null ? [] : [value];
}

function names(value) {
  return asItems(value)
    .map((item) => typeof item === "string" ? item : item?.name)
    .filter((name) => typeof name === "string" && name.trim())
    .map((name) => name.trim());
}

function httpsUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'");
}

function extractApplicationUrl(instructions) {
  if (typeof instructions !== "string" || !instructions.trim()) return null;
  const links = [];
  const anchorPattern = /<a\b[^>]*href\s*=\s*["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const markdownPattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/gi;
  let match;

  while ((match = anchorPattern.exec(instructions))) {
    const label = match[2].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    links.push({ url: decodeHtml(match[1]), label });
  }
  while ((match = markdownPattern.exec(instructions))) {
    links.push({ label: match[1].trim(), url: decodeHtml(match[2]) });
  }

  const applicationLink = links.find(({ label }) => /\b(apply|application|submit|recruit|career|vacanc|job)\b/i.test(label));
  if (applicationLink) return httpsUrl(applicationLink.url);
  if (links.length === 1 && /\b(apply|application|submit|recruit)\b/i.test(instructions)) {
    return httpsUrl(links[0].url);
  }
  return null;
}

function isoDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function normalizeReliefWebJob(item) {
  const fields = item?.fields;
  if (!fields || item.id == null || typeof fields.title !== "string") return null;

  const countries = asItems(fields.country);
  if (!countries.some((country) =>
    country?.iso3?.toUpperCase() === "RWA" || country?.name?.toLowerCase() === "rwanda",
  )) {
    return null;
  }

  const instructions = [fields["how_to_apply-html"], fields.how_to_apply]
    .filter((value) => typeof value === "string")
    .join("\n");
  const officialApplyUrl = extractApplicationUrl(instructions);
  if (!officialApplyUrl) return null;

  const cityNames = names(fields.city);
  const organization = names(fields.source)[0] || "ReliefWeb listing";
  const title = fields.title.trim().slice(0, 180);
  const location = (cityNames.length ? cityNames.join(", ") : "Rwanda").slice(0, 180);
  const lowerLocation = location.toLowerCase();
  const locationType = lowerLocation.includes("kigali")
    ? "Kigali"
    : /\b(remote|home-based|home based)\b/i.test(location)
      ? "Remote"
      : "Field / Districts";
  const category = names(fields.career_categories)[0] || "Humanitarian";
  const canonicalUrl = httpsUrl(fields.url) || `https://reliefweb.int/node/${encodeURIComponent(item.id)}`;
  const id = String(item.id);

  return {
    // Shorten the title first so the unique ID is never cut off.
    slug: `${slugifyJob(title).slice(0, 140).replace(/-$/, "")}-${slugifyJob(`reliefweb ${id}`)}`,
    source_name: "ReliefWeb API",
    external_id: id,
    dedup_hash: `reliefweb:${id}`,
    title,
    organization: organization.slice(0, 180),
    location,
    location_type: locationType,
    contract_type: (names(fields.type)[0] || "Not specified").slice(0, 100),
    category: category.slice(0, 120),
    posted_at: isoDate(fields.date?.created) || new Date().toISOString(),
    deadline_at: isoDate(fields.date?.closing),
    summary: `Job listing published by ${organization} via ReliefWeb. See the linked source for full details.`,
    responsibilities: [],
    qualifications: [],
    official_apply_url: officialApplyUrl,
    source_url: canonicalUrl,
    status: "draft",
  };
}


export async function fetchRwandaReliefWebJobs({
  appname,
  fetchImpl = fetch,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  maxAttempts = 3,
}) {
  if (!appname?.trim()) {
    throw new Error("RELIEFWEB_APPNAME must contain the appname approved by ReliefWeb.");
  }

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error("maxAttempts must be an integer between 1 and 5.");
  }

  const jobs = [];
  const queryUrl = new URL(endpoint);
  queryUrl.searchParams.set("appname", appname.trim());

  for (let page = 0; page < maxPages; page += 1) {
    const requestOptions = {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filter: { field: "country.name.exact", value: "Rwanda" },
        fields: {
          include: [
            "title",
            "url",
            "source.name",
            "date.created",
            "date.closing",
            "country.iso3",
            "city.name",
            "type.name",
            "career_categories.name",
            "how_to_apply",
            "how_to_apply-html",
          ],
        },
        limit: pageSize,
        offset: page * pageSize,
        preset: "latest",
        profile: "list",
        sort: ["date.created:desc"],
      }),
      signal: AbortSignal.timeout(20_000),
    };

    let result;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await fetchImpl(queryUrl, requestOptions);

        if (!response.ok) {
          const retryable = [429, 500, 502, 503, 504].includes(response.status);

          const error = new Error(
            `ReliefWeb API request failed (HTTP ${response.status}).`,
          );
          error.status = 502;

          if (!retryable || attempt === maxAttempts) {
            throw error;
          }

          await sleepImpl(500 * attempt);
          continue;
        }

        result = await response.json();

        if (!Array.isArray(result.data)) {
          const error = new Error(
            "ReliefWeb API returned an unexpected response without a data list.",
          );
          error.status = 502;
          throw error;
        }

        break;
      } catch (error) {
        if (error.status) {
          throw error;
        }

        if (attempt === maxAttempts) {
          const finalError = new Error(
            `ReliefWeb API request failed after ${maxAttempts} attempts: ${error.message}`,
          );
          finalError.status = 502;
          throw finalError;
        }

        await sleepImpl(500 * attempt);
      }
    }

    jobs.push(...result.data);

    if (result.data.length < pageSize || jobs.length >= result.totalCount) {
      break;
    }
  }

  return jobs;
}
