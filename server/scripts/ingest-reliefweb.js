import "dotenv/config";
import { getReliefWebAppname } from "../src/ingestion/config.js";
import { syncReliefWebJobs } from "../src/ingestion/sync-reliefweb.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before importing jobs.");
}
const appname = getReliefWebAppname();
if (!appname) {
  throw new Error("RELIEFWEB_APPNAME must be configured with the appname approved by ReliefWeb.");
}

const { pool } = await import("../src/lib/db.js");
try {
  const result = await syncReliefWebJobs({ appname });
  console.log(`ReliefWeb sync complete: ${result.imported} imported or updated, ${result.skipped} skipped, ${result.fetched} fetched.`);
  console.log("Imported listings remain drafts for admin review before publication.");
} finally {
  await pool.end();
}
