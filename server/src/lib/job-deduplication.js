import { pool } from "./db.js";

export async function findMatchingJob(databasePool = pool, job, { excludeSlug = null } = {}) {
  const { rows } = await databasePool.query(
    `SELECT id, slug, source_name, external_id, description
     FROM public.jobs
     WHERE ($6::text IS NULL OR slug <> $6)
       AND (
         ($1::text IS NOT NULL AND external_id IS NOT NULL AND source_name = $1 AND external_id = $2)
         OR ($3::text IS NOT NULL AND LOWER(BTRIM(source_url)) = LOWER(BTRIM($3)))
         OR (
           LOWER(REGEXP_REPLACE(BTRIM(title), '[[:space:]]+', ' ', 'g')) =
             LOWER(REGEXP_REPLACE(BTRIM($4), '[[:space:]]+', ' ', 'g'))
           AND LOWER(REGEXP_REPLACE(BTRIM(organization), '[[:space:]]+', ' ', 'g')) =
             LOWER(REGEXP_REPLACE(BTRIM($5), '[[:space:]]+', ' ', 'g'))
         )
       )
     ORDER BY (source_name = $1 AND external_id = $2) DESC
     LIMIT 1`,
    [
      job.source_name ?? null,
      job.external_id ?? null,
      job.source_url ?? null,
      job.title,
      job.organization,
      excludeSlug,
    ],
  );
  return rows[0] || null;
}
