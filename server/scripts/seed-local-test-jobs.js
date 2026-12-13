import "dotenv/config";
import { createLocalTestPool } from "./local-test-db.js";
import { localTestJobs } from "./local-test-job-data.js";

const pool = createLocalTestPool();

try {
  await pool.query("BEGIN");
  let inserted = 0;
  for (const job of localTestJobs) {
    const result = await pool.query(
      `INSERT INTO public.jobs (
         slug, source_name, external_id, dedup_hash, title, organization, location,
         location_type, contract_type, category, summary, official_apply_url,
         source_url, status
       ) VALUES (
         $1, 'JobBridge Local Test', $2, $3, $4, $5, $6, $7, $8, $9,
         'Local test listing; not for publication.',
         'https://example.org/jobbridge-local-test',
         'https://example.org/jobbridge-local-test', 'draft'
       )
       ON CONFLICT DO NOTHING`,
      [
        job.slug,
        job.externalId,
        `jobbridge-local-test:${job.externalId}`,
        job.title,
        job.organization,
        job.location,
        job.locationType,
        job.contractType,
        job.category,
      ],
    );
    inserted += result.rowCount;
  }
  await pool.query("COMMIT");
  console.log(`Local test seed complete: ${inserted} draft rows inserted (3 TEST jobs requested).`);
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
