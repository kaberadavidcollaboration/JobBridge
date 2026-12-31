import { stripHtml } from "../engine.js";

const maxFeedBytes = 10 * 1024 * 1024;
let parserPromise;

async function getParser() {
  if (!parserPromise) {
    parserPromise = import("rss-parser").then(({ default: Parser }) => new Parser({
      customFields: {
        item: [
          "content:encoded",
          "dc:creator",
          "company",
          "location",
          "applyUrl",
          "apply_url",
          "application_url",
        ],
      },
    }));
  }
  return parserPromise;
}

function asText(value) {
  if (Array.isArray(value)) return value.map(asText).join(" ");
  if (value && typeof value === "object") {
    return stripHtml(value._ || value.name || "");
  }
  return typeof value === "string" ? stripHtml(value) : "";
}

function getDescription(item) {
  return asText(
    item["content:encoded"] ||
    item.content ||
    item.contentSnippet ||
    item.summary ||
    item.description,
  );
}

function getLocation(item, description, source) {
  const explicitLocation = asText(item.location);
  if (explicitLocation) return explicitLocation;

  const match = description.match(
    /\b(?:location|country|duty station):\s*(.+?)(?=\s+\b(?:organization|company|source|closing date|deadline|job type):|$)/i,
  );
  if (match) return match[1].trim();

  const categories = (item.categories || []).map(asText);
  const knownLocation = categories.find((category) =>
    /\b(?:rwanda|remote|worldwide|united states|canada|europe|africa)\b/i.test(category),
  );
  if (knownLocation) return knownLocation;

  if (/jobicy|himalayas/i.test(source.name)) return "Remote";
  return "Not specified";
}

function getCompany(item, source, title, description) {
  const explicitCompany = asText(
    item.company || item["dc:creator"] || item.creator || item.author,
  );
  if (explicitCompany) return explicitCompany;

  const companyMatch = description.match(
    /\b(?:organization|company|employer|source):\s*(.+?)(?=\s+\b(?:country|location|closing date|deadline):|$)/i,
  );
  if (companyMatch) return companyMatch[1].trim();

  return source.name;
}

export async function parseRssXml(xml, source, parserImpl) {
  if (Buffer.byteLength(xml, "utf8") > maxFeedBytes) {
    throw new Error(`${source.name} feed exceeded the 10 MB limit.`);
  }

  const activeParser = parserImpl || await getParser();
  const feed = await activeParser.parseString(xml);
  return (feed.items || []).map((item) => {
    const title = asText(item.title);
    const description = getDescription(item);
    return {
      title,
      company: getCompany(item, source, title, description),
      location: getLocation(item, description, source),
      url: asText(item.link || item.guid),
      postedAt: item.isoDate || item.pubDate || null,
      description,
      applyUrl: asText(item.applyUrl || item.apply_url || item.application_url) || undefined,
      categories: (item.categories || []).map(asText),
    };
  });
}

export async function fetchRssJobs({
  url,
  signal,
  source,
  fetchImpl = fetch,
  parserImpl,
}) {
  const response = await fetchImpl(url, {
    redirect: "error",
    headers: {
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      "User-Agent": "JobBridgePublicFeedImporter/1.0",
    },
    signal,
  });
  if (!response.ok) {
    let reason = "";
    try {
      const payload = await response.json();
      if (typeof payload?.error === "string") reason = payload.error.slice(0, 200);
    } catch {
      reason = "";
    }
    throw new Error(
      `${source.name} feed request failed with HTTP ${response.status}${reason ? `: ${reason}` : "."}`,
    );
  }

  const xml = await response.text();
  return parseRssXml(xml, source, parserImpl);
}

export async function rssAdapter(request) {
  return fetchRssJobs(request);
}
