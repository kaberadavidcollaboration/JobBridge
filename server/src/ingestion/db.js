import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { slugifyJob } from "../lib/job-validation.js";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured for job ingestion.",
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

function toDatabaseRow(job) {
  const digest = createHash("sha256")
    .update(`${job.sourceName}\n${job.originalUrl}`)
    .digest("hex")
    .slice(0, 12);
  const postedAt = new Date(job.postedAt || Date.now());
  const postedAtValue = Number.isNaN(postedAt.getTime())
    ? new Date().toISOString()
    : postedAt.toISOString();

  return {
    slug: `${slugifyJob(`${job.title}-${job.sourceName}`).slice(0, 165)}-${digest}`,
    source_name: job.sourceName,
    title: job.title,
    organization: job.company,
    location: job.location,
    location_type: /\bremote\b/i.test(job.location) ? "Remote" : "Not specified",
    contract_type: "Not specified",
    category: "General",
    posted_at: postedAtValue,
    summary: job.description.slice(0, 5_000) ||
      `Job listing published by ${job.sourceName}.`,
    description: job.description || null,
    official_apply_url: job.applyUrl || job.originalUrl,
    source_url: job.originalUrl,
    status: "draft",
    raw_source_payload: {
      sourceName: job.sourceName,
      originalUrl: job.originalUrl,
    },
  };
}

function isUniqueViolation(error) {
  return error?.code === "23505";
}

function throwDatabaseError(error) {
  const failure = new Error(`Could not upsert job listings: ${error.message}`);
  failure.code = error.code;
  throw failure;
}

async function upsertOne(row) {
  const { data, error } = await supabase
    .from("jobs")
    .upsert(row, { onConflict: "source_url", ignoreDuplicates: true })
    .select("id");
  if (error) throw error;
  return data?.length ?? 0;
}

export async function upsertJobs(jobs) {
  if (!Array.isArray(jobs)) throw new TypeError("jobs must be an array.");
  if (jobs.length === 0) return 0;

  const rows = jobs.map(toDatabaseRow);
  const { data, error } = await supabase
    .from("jobs")
    .upsert(rows, { onConflict: "source_url", ignoreDuplicates: true })
    .select("id");

  if (!error) return data?.length ?? 0;
  if (!isUniqueViolation(error)) throwDatabaseError(error);

  let inserted = 0;
  for (const row of rows) {
    try {
      inserted += await upsertOne(row);
    } catch (rowError) {
      if (isUniqueViolation(rowError)) continue;
      const failure = new Error(`Could not upsert job listings: ${rowError.message}`);
      failure.code = rowError.code;
      failure.inserted = inserted;
      throw failure;
    }
  }
  return inserted;
}
