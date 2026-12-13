import "dotenv/config";
import { createLocalTestPool } from "./local-test-db.js";
import { localTestSlugs } from "./local-test-job-data.js";

const pool = createLocalTestPool();

try {
  const { rowCount } = await pool.query(
    `DELETE FROM public.jobs
     WHERE source_name = 'JobBridge Local Test'
       AND slug = ANY($1::text[])
       AND title LIKE 'TEST - %'`,
    [localTestSlugs],
  );
  console.log(`Local test cleanup complete: ${rowCount} matching test rows removed.`);
} finally {
  await pool.end();
}
