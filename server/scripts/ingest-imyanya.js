import "dotenv/config";
import { syncImyanyaJobs } from "../src/ingestion/sync-imyanya.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before importing jobs.");
}
const { pool } = await import("../src/lib/db.js");
try {
  const result = await syncImyanyaJobs();
  console.log(`Imyanya sync complete: ${result.imported} imported or updated, ${result.skipped} skipped, ${result.fetched} fetched.`);
  console.log("Imported listings remain drafts for admin review before publication.");
} finally {
  await pool.end();
}
