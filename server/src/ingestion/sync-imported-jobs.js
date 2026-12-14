import { pool } from "../lib/db.js";
import { findMatchingJob } from "../lib/job-deduplication.js";

const insertColumns = [
  "slug",
  "source_name",
  "external_id",
  "dedup_hash",
  "title",
  "organization",
  "location",
  "location_type",
  "contract_type",
  "category",
  "posted_at",
  "deadline_at",
  "summary",
  "description",
  "image_url",
  "responsibilities",
  "qualifications",
  "official_apply_url",
  "source_url",
  "status",
];

export async function syncImportedJobs({
  sourceJobs,
  normalizeJob,
  dbPool = pool,
}) {
  let imported = 0;
  let skipped = 0;

  for (const sourceJob of sourceJobs) {
    const job = normalizeJob(sourceJob);
    if (!job) {
      skipped += 1;
      continue;
    }

    const existing = await findMatchingJob(dbPool, job);

    if (existing) {
      if (existing.source_name === job.source_name && existing.external_id === job.external_id) {
        await dbPool.query(
          `UPDATE public.jobs
           SET deadline_at = $1, official_apply_url = $2, source_url = $3,
               summary = CASE
                 WHEN summary LIKE 'Job listing published by % via ReliefWeb. See the linked source for details.'
                 THEN $4 ELSE summary END,
               description = COALESCE($5, description),
               image_url = COALESCE($6, image_url),
               updated_at = NOW()
           WHERE id = $7`,
          [
            job.deadline_at,
            job.official_apply_url,
            job.source_url,
            job.summary,
            job.description ?? null,
            job.image_url ?? null,
            existing.id,
          ],
        );
        imported += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    const values = insertColumns.map((column) => job[column] ?? null);
    const placeholders = values.map((_, index) => `$${index + 1}`);
    const { rows } = await dbPool.query(
      `INSERT INTO public.jobs (${insertColumns.join(", ")})
       VALUES (${placeholders.join(", ")})
       ON CONFLICT DO NOTHING
       RETURNING id`,
      values,
    );
    if (rows.length) imported += 1;
    else skipped += 1;
  }

  return { imported, skipped };
}
