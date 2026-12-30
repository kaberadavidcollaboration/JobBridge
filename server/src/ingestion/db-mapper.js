import { createHash } from "node:crypto";
import { slugifyJob } from "../lib/job-validation.js";
import { assessRwandaEligibility } from "./rwanda-eligibility.js";

const autoPublishSources = new Set([
  "ReliefWeb",
  "Devex",
  "Impactpool",
  "Unstop",
]);

function normalizeCountryCode(value) {
  if (!value) return null;

  const code = String(value).trim().toUpperCase();

  if (code === "RWA") return "RW";

  if (/^[A-Z]{2}$/.test(code)) return code;

  throw new Error("Country code must use ISO 3166-1 alpha-2 format.");
}

export function toDatabaseRow(job) {
  if (!job || typeof job !== "object") {
    throw new TypeError("A valid job object is required.");
  }

  const sourceName = String(job.sourceName || "").trim();
  const originalUrl = String(
    job.originalUrl || job.sourceUrl || job.url || "",
  ).trim();

  const applicationUrlCandidate = String(
    job.officialApplyUrl || job.applyUrl || "",
  ).trim();

  if (!sourceName || !originalUrl) {
    throw new Error("Job source name and original listing URL are required.");
  }

  if (applicationUrlCandidate && !/^https:\/\//i.test(applicationUrlCandidate)) {
    throw new Error(
      "The employer application URL must use HTTPS.",
    );
  }

  const parsedListingUrl = new URL(originalUrl);

  if (!["http:", "https:"].includes(parsedListingUrl.protocol)) {
    throw new Error("The original listing URL must use HTTP or HTTPS.");
  }

  let applicationUrl = "";
  if (applicationUrlCandidate) {
    const parsedApplicationUrl = new URL(applicationUrlCandidate);
    if (parsedApplicationUrl.protocol !== "https:") {
      throw new Error("The application URL must use HTTPS.");
    }
    if (parsedApplicationUrl.href !== parsedListingUrl.href) {
      applicationUrl = parsedApplicationUrl.href;
    }
  }

  const title = String(job.title || "").trim();

  if (!title) {
    throw new Error("Job title is required.");
  }

  const digest = createHash("sha256")
    .update(`${sourceName}\n${originalUrl}`)
    .digest("hex")
    .slice(0, 12);

  const postedAt = new Date(job.postedAt || Date.now());

  const postedAtValue = Number.isNaN(postedAt.getTime())
    ? new Date().toISOString()
    : postedAt.toISOString();

  const deadlineAt = job.deadlineAt
    ? new Date(job.deadlineAt)
    : null;

  if (deadlineAt && Number.isNaN(deadlineAt.getTime())) {
    throw new Error("The job deadline is invalid.");
  }

  const description = String(job.description || "").trim();
  const company = String(job.company || "").trim();
  const category = [
    job.category,
    ...(Array.isArray(job.categories) ? job.categories : []),
  ].find((value) => typeof value === "string" && value.trim())?.trim() || "General";
  const eligibility = assessRwandaEligibility(job);
  const eligibleForAutoPublication = [
    "rwanda_based",
    "rwanda_eligible",
  ].includes(eligibility.status);
  const hasUnexpiredDeadline =
    !deadlineAt || deadlineAt.getTime() >= Date.now();
  const autoPublish =
    autoPublishSources.has(sourceName) &&
    eligibleForAutoPublication &&
    Boolean(applicationUrl) &&
    hasUnexpiredDeadline;
  const syncedAt = new Date().toISOString();

  return {
    slug: `${slugifyJob(`${title}-${sourceName}`).slice(0, 165)}-${digest}`,

    source_name: sourceName,
    external_id: job.externalId ? String(job.externalId) : null,

    title,
    organization: company || sourceName,
    location: String(job.location || "Rwanda").trim(),

    location_type: /\bremote\b/i.test(job.location || "")
      ? "Remote"
      : "Not specified",

    contract_type: "Not specified",
    category,

    posted_at: postedAtValue,
    deadline_at: deadlineAt ? deadlineAt.toISOString() : null,

    summary: description.slice(0, 5000) ||
      `Job listing published by ${sourceName}.`,

    description: description || null,

    official_apply_url: applicationUrl || null,
    source_url: originalUrl,

    country_code: normalizeCountryCode(job.countryCode),
    city: job.city || null,

    status: autoPublish ? "active" : "draft",
    review_status: autoPublish ? "approved" : "pending",
    eligibility_status: eligibility.status,
    eligibility_evidence: autoPublish
      ? {
          sourceUrl: originalUrl,
          reason: eligibility.reason,
          method: "Source metadata and direct HTTPS application URL were validated automatically.",
        }
      : {},
    approved_at: autoPublish ? syncedAt : null,
    approved_by: null,

    last_synced_at: syncedAt,

    raw_source_payload: {
      sourceName,
      originalUrl,
      officialApplyUrl: applicationUrl || null,
      applicationLinkCandidates: Array.isArray(job.applicationLinkCandidates)
        ? job.applicationLinkCandidates
        : [],
      sourceCategories: Array.isArray(job.categories) ? job.categories : [],
      sourcePayload: job.rawSourcePayload || null,
    },
  };
}