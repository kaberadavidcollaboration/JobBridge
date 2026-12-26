import { pool } from "./db.js";

export async function publishAllDraftJobs(dbPool = pool) {
  const { rows } = await dbPool.query(
    `UPDATE public.jobs
     SET status = 'active', updated_at = NOW()
     WHERE status = 'draft' AND (deadline_at IS NULL OR deadline_at >= NOW())
     RETURNING id`,
  );
  return rows.length;
}
