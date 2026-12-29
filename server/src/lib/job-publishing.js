import { pool } from "./db.js";

const contentHashSql = `
  md5(concat_ws(E'\\n',
    COALESCE(title, ''),
    COALESCE(organization, ''),
    COALESCE(location, ''),
    COALESCE(official_apply_url, ''),
    COALESCE(source_url, ''),
    COALESCE(deadline_at::text, ''),
    COALESCE(summary, ''),
    COALESCE(description, ''),
    COALESCE(country_code, ''),
    COALESCE(city, '')
  ))
`;

export async function approveJob(
  slug,
  adminId,
  eligibilityStatus,
  evidence,
  dbPool = pool,
) {
  if (!["rwanda_based", "rwanda_eligible"].includes(eligibilityStatus)) {
    throw new Error("A confirmed Rwanda eligibility status is required.");
  }

  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) {
    throw new Error("Eligibility evidence must be an object.");
  }

  const { rows } = await dbPool.query(
    `UPDATE public.jobs
     SET review_status = 'approved',
         eligibility_status = $1,
         eligibility_evidence = $2::jsonb,
         approved_at = NOW(),
         approved_by = $3,
         approval_content_hash = ${contentHashSql},
         rejection_reason = NULL
     WHERE slug = $4
       AND status = 'draft'
       AND official_apply_url ~* '^https://[^[:space:]]+$'
       AND (deadline_at IS NULL OR deadline_at >= NOW())
     RETURNING id, slug, review_status, eligibility_status`,
    [
      eligibilityStatus,
      JSON.stringify(evidence),
      adminId,
      slug,
    ],
  );

  if (!rows.length) {
    throw new Error(
      "Job not found or it does not meet the approval requirements.",
    );
  }

  return rows[0];
}

export async function backfillMissingDescription(
  jobId,
  description,
  dbPool = pool,
) {
  const cleanedDescription =
    typeof description === "string" ? description.trim() : "";
  if (!cleanedDescription) return null;

  const { rows } = await dbPool.query(
    `UPDATE public.jobs
     SET description = $1,
         status = 'draft',
         review_status = 'pending',
         eligibility_status = 'unconfirmed',
         eligibility_evidence = '{}'::jsonb,
         approved_at = NULL,
         approved_by = NULL,
         approval_content_hash = NULL,
         rejection_reason = NULL,
         updated_at = NOW()
     WHERE id = $2
       AND status <> 'closed'
       AND (description IS NULL OR BTRIM(description) = '')
     RETURNING id, slug, description, status, review_status`,
    [cleanedDescription, jobId],
  );

  return rows[0] || null;
}

export async function publishAllDraftJobs(dbPool = pool) {
  const { rows } = await dbPool.query(
    `UPDATE public.jobs
     SET status = 'active',
         updated_at = NOW()
     WHERE status = 'draft'
       AND review_status = 'approved'
       AND eligibility_status IN ('rwanda_based', 'rwanda_eligible')
       AND approval_content_hash = ${contentHashSql}
       AND official_apply_url ~* '^https://[^[:space:]]+$'
       AND (deadline_at IS NULL OR deadline_at >= NOW())
     RETURNING id`,
  );

  return rows.length;
}

export async function publishDraftJob(slug, dbPool = pool) {
  const { rows } = await dbPool.query(
    `UPDATE public.jobs
     SET status = 'active',
         updated_at = NOW()
     WHERE slug = $1
       AND status = 'draft'
       AND review_status = 'approved'
       AND eligibility_status IN ('rwanda_based', 'rwanda_eligible')
       AND approval_content_hash = ${contentHashSql}
       AND official_apply_url ~* '^https://[^[:space:]]+$'
       AND (deadline_at IS NULL OR deadline_at >= NOW())
     RETURNING id, slug, status`,
    [slug],
  );

  if (!rows.length) {
    throw new Error(
      "Job not found or it does not meet the publication requirements.",
    );
  }

  return rows[0];
}