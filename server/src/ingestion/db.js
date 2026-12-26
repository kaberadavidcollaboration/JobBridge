import { createClient } from "@supabase/supabase-js";
import { toDatabaseRow } from "./db-mapper.js";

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
