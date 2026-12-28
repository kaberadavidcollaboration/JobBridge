import { assessRwandaEligibility } from "../ingestion/rwanda-eligibility.js";
import {
  getApprovedProviderByName,
  getApprovedProviderFromUrl,
} from "../ingestion/approved-providers.js";

const MAX_CSV_BYTES = 500_000;
const MAX_IMPORT_ROWS = 100;

const columnAliases = {
  title: ["title", "job title", "position", "role", "job", "opportunity name", "data"],
  organization: ["organization", "organization name", "company", "company name", "employer", "employer name", "hiring organization", "data3"],
  location: ["location", "job location", "work location", "duty station", "city", "place of work", "data4"],
  country_code: ["country code", "country_code", "country", "country name", "country/region", "country of work", "country of assignment", "duty station country", "work country", "location country", "job country"],
  location_type: ["location type"],
  contract_type: ["contract type", "employment type"],
  seniority_level: ["seniority", "seniority level", "career level", "experience level", "data6"],
  category: ["category", "job category"],
  summary: ["summary"],
  description: [
    "description",
    "job description",
    "job_description",
    "full description",
    "full job description",
    "full_description",
    "full_job_description",
  ],
  official_apply_url: ["official_apply_url", "application_url", "application url", "apply_url", "apply url", "application link", "apply link"],
  source_name: ["source", "source name", "source_name", "provider", "platform"],
  source_url: ["source_url", "source url", "listing url", "job url", "source link", "link", "guid"],
  source_hint_url: ["web scraper start url", "start url", "search url"],
  deadline_at: ["deadline_at", "deadline", "closing date"],
};

function normalizeHeader(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[_/\\-]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function getApprovedSource(sourceUrl, declaredSource, defaultSourceName, sourceHintUrl) {
  const declaredName = (typeof declaredSource === "string" ? declaredSource.trim() : "") ||
    (typeof defaultSourceName === "string" ? defaultSourceName.trim() : "");
  const declaredProvider = getApprovedProviderByName(declaredName);
  const hintedProvider = getApprovedProviderFromUrl(sourceHintUrl);
  if (declaredProvider && hintedProvider && declaredProvider.name !== hintedProvider.name) {
    return { error: `Selected provider does not match the ${hintedProvider.name} source page.` };
  }
  const source = sourceUrl
    ? getApprovedProviderFromUrl(sourceUrl)
    : declaredProvider || hintedProvider;
  if (!source) {
    return {
      error: "Use a source_url from ReliefWeb, Impactpool, Devex, or Unstop; include a recognized source column, or select a provider before importing.",
    };
  }

  if (sourceUrl && declaredName && declaredName.toLowerCase() !== source.name.toLowerCase()) {
    return { error: `Source name does not match the ${source.name} listing URL.` };
  }

  return { source };
}

function normalizeSeniority(value) {
  const level = value.toLowerCase();
  if (/\bexecutive\b|\bdirector\b|\bhead\b/.test(level)) return "Executive / Country leadership";
  if (/\bmanager\b|\blead\b|\bcoordinator\b/.test(level)) return "Manager / Team lead";
  if (/\bsenior\b/.test(level)) return "Senior professional";
  if (/\bvolunteer\b/.test(level)) return "Volunteer";
  if (/\bintern\b|\bstudent\b/.test(level)) return "Internship / Student";
  if (/\bjunior\b|\bentry\b|\bassistant\b/.test(level)) return "Entry level";
  if (/\bofficer\b|\bassociate\b|\bmid\b|\bprofessional\b/.test(level)) return "Officer / Professional";
  return "Not specified";
}

function getDirectListingUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (/^\/(?:search|jobs?)\/?$/i.test(url.pathname)) return "";
    return value;
  } catch {
    return value;
  }
}

function getLocationFromDescription(description) {
  const plainText = description
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/\s+/g, " ");
  const match = plainText.match(
    /\b(?:job location|work location|duty station|place of work|location|country of assignment|country)\s*[:=-]\s*(.+?)(?=\s+\b(?:organization|company|source|closing date|deadline|job type):|[.;\n]|$)/i,
  );
  return match?.[1]?.trim() || "";
}

function readCsvRows(csv) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function parseJobsCsv(csv, { defaultSourceName = "" } = {}) {
  if (typeof csv !== "string" || !csv.trim()) {
    throw new Error("Choose a non-empty CSV file.");
  }
  if (Buffer.byteLength(csv, "utf8") > MAX_CSV_BYTES) {
    throw new Error("CSV files must be 500 KB or smaller.");
  }

  const rows = readCsvRows(csv);
  if (rows.length < 2) throw new Error("The CSV must include a header and at least one job.");

  const headers = rows[0].map(normalizeHeader);
  if (headers.some((header) => !header)) {
    throw new Error("Every CSV column must have a header.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column headers.");
  }

  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const findColumn = (aliases) => aliases
    .map(normalizeHeader)
    .find((alias) => headerIndexes.has(alias));
  const dataRows = rows.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_IMPORT_ROWS} jobs at a time.`);
  }

  return dataRows.map((values, index) => {
    if (values.length !== headers.length) {
      return {
        row: index + 2,
        error: `Expected ${headers.length} columns but found ${values.length}.`,
      };
    }
    const valueFor = (aliases) => {
      const header = findColumn(aliases);
      return header === undefined ? "" : (values[headerIndexes.get(header)] || "").trim();
    };
    const rawTitle = valueFor(columnAliases.title);
    const title = rawTitle || `Untitled opportunity (CSV row ${index + 2})`;
    const description = valueFor(columnAliases.description);
    const country = valueFor(columnAliases.country_code);
    const hasCountryColumn = findColumn(columnAliases.country_code) !== undefined;
    const rawLocation = valueFor(columnAliases.location);
    const countryIncludesRwanda = /\brwanda\b/i.test(country);
    const countryIsRwanda = /^(?:rwanda|rw|rwa)$/i.test(country) ||
      /^(?:rw|rwa)$/i.test(rawLocation);
    const countryCode = countryIsRwanda
      ? "RWA"
      : /^[A-Z]{2,3}$/i.test(country) ? country.toUpperCase() : "";
    const location = rawLocation && !/^(?:rw|rwa)$/i.test(rawLocation)
      ? rawLocation
      : getLocationFromDescription(description) ||
        (countryCode === "RWA" ? "Rwanda" : "Not specified");
    const sourceUrl = valueFor(columnAliases.source_url);
    const directListingUrl = getDirectListingUrl(sourceUrl);
    const sourceHintUrl = valueFor(columnAliases.source_hint_url);
    const { source, error: sourceError } = getApprovedSource(
      sourceUrl,
      valueFor(columnAliases.source_name),
      defaultSourceName,
      sourceHintUrl,
    );
    if (sourceError) return { row: index + 2, title, error: sourceError };

    const eligibility = assessRwandaEligibility({
      countryCode,
      location,
      eligibleCountries: countryIncludesRwanda && !countryIsRwanda ? ["Rwanda"] : [],
      description,
    });
    const inferredRwandaLocation = eligibility.status === "rwanda_based";
    const databaseCountryCode = countryCode === "RWA" || inferredRwandaLocation
      ? "RW"
      : countryCode.length === 2 ? countryCode : "";
    const explicitNonRwandaCountry = hasCountryColumn &&
      country.trim() &&
      !countryIsRwanda &&
      !countryIncludesRwanda &&
      !/^(?:remote|worldwide|global|not specified|unspecified|n\/a)$/i.test(country);
    if (explicitNonRwandaCountry || eligibility.status === "unconfirmed") {
      return {
        row: index + 2,
        title,
        skipped: true,
        skipReason: explicitNonRwandaCountry
          ? "The listed country is not Rwanda."
          : "No Rwanda location or eligibility evidence was found.",
      };
    }

    const officialApplyUrl = valueFor(columnAliases.official_apply_url);
    const reviewReasons = [];
    if (!rawTitle) reviewReasons.push("Job title is missing.");
    if (!valueFor(columnAliases.organization)) reviewReasons.push("Organization is missing.");
    if (!rawLocation) reviewReasons.push("Location is missing.");
    if (!description) reviewReasons.push("Full job description is missing.");
    if (!directListingUrl) reviewReasons.push("Direct job listing URL is missing.");
    if (!officialApplyUrl) reviewReasons.push("Official application URL is missing.");

    return {
      row: index + 2,
      title,
      eligibilityStatus: eligibility.status,
      eligibilityReason: eligibility.reason,
      reviewReasons,
      job: {
        title,
        organization: valueFor(columnAliases.organization) || "Organization not listed",
        location,
        ...(databaseCountryCode ? { country_code: databaseCountryCode } : {}),
        location_type: valueFor(columnAliases.location_type) || location,
        contract_type: valueFor(columnAliases.contract_type) || "Not specified",
        seniority_level: normalizeSeniority(valueFor(columnAliases.seniority_level)),
        category: valueFor(columnAliases.category) || "General",
        summary: valueFor(columnAliases.summary) || description || title,
        description,
        official_apply_url: officialApplyUrl || null,
        source_url: directListingUrl || null,
        deadline_at: valueFor(columnAliases.deadline_at) || null,
        source_name: source.name,
      },
    };
  });
}