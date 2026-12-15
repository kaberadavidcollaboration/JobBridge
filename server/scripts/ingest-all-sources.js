import "dotenv/config";
import { pool } from "../src/lib/db.js";
import { syncReliefWebApiJobs } from "../src/ingestion/sync-reliefweb-api.js";
import { syncReliefWebRssJobs } from "../src/ingestion/sync-reliefweb-rss.js";
import { syncAkaziJobs } from "../src/ingestion/akazi.js";
import { syncImyanyaJobs } from "../src/ingestion/sync-imyanya.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before importing jobs.");
}

const sources = [
  ["ReliefWeb API", syncReliefWebApiJobs],
  ["ReliefWeb RSS", syncReliefWebRssJobs],
  ["Akazi Rwanda", syncAkaziJobs],
  ["Imyanya RSS", syncImyanyaJobs],
];
let failures = 0;

try {
  for (const [name, sync] of sources) {
    try {
      const result = await sync();
      console.log(
        `${name}: fetched ${result.fetched}, imported or updated ${result.imported}, skipped ${result.skipped}.`,
      );
    } catch (error) {
      failures += 1;
      console.error(`${name} failed: ${error.message}`);
    }
  }
} finally {
  await pool.end();
}

console.log("New imported listings remain drafts for administrator review.");
if (failures) process.exitCode = 1;
