import { pool } from "../lib/db.js";
import { getReliefWebAppname } from "./config.js";
import { fetchRwandaReliefWebJobs, normalizeReliefWebJob } from "./reliefweb.js";

export async function syncReliefWebJobs({
  appname = getReliefWebAppname(),
  dbPool = pool,
  fetchImpl = fetch,
} = {}) {
  if (!appname) {
    const error = new Error("ReliefWeb ingestion skipped: RELIEFWEB_APPNAME is missing or still a placeholder.");
    error.status = 503;
    throw error;
  }

  const sourceJobs = await fetchRwandaReliefWebJobs({ appname, fetchImpl });
  let imported = 0;
  let skipped = 0;

  for (const sourceJob of sourceJobs) {
    const job = normalizeReliefWebJob(sourceJob);
    if (!job) {
      skipped += 1;
      continue;
    }

    await dbPool.query(
      `INSERT INTO public.jobs (
         slug, source_name, external_id, dedup_hash, title, organization, location,
         location_type, contract_type, category, posted_at, deadline_at, summary,
         responsibilities, qualifications, official_apply_url, source_url, status
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'draft'
       )
       ON CONFLICT (source_name, external_id) DO UPDATE SET
         slug = EXCLUDED.slug,
         dedup_hash = EXCLUDED.dedup_hash,
         title = EXCLUDED.title,
         organization = EXCLUDED.organization,
         location = EXCLUDED.location,
         location_type = EXCLUDED.location_type,
         contract_type = EXCLUDED.contract_type,
         category = EXCLUDED.category,
         posted_at = EXCLUDED.posted_at,
         deadline_at = EXCLUDED.deadline_at,
         summary = EXCLUDED.summary,
         official_apply_url = EXCLUDED.official_apply_url,
         source_url = EXCLUDED.source_url,
         updated_at = NOW()`,
      [
        job.slug,
        job.source_name,
        job.external_id,
        job.dedup_hash,
        job.title,
        job.organization,
        job.location,
        job.location_type,
        job.contract_type,
        job.category,
        job.posted_at,
        job.deadline_at,
        job.summary,
        job.responsibilities,
        job.qualifications,
        job.official_apply_url,
        job.source_url,
      ],
    );
    imported += 1;
  }

  return { fetched: sourceJobs.length, imported, skipped };
}
