import { pool } from "../lib/db.js";
import {
  fetchImyanyaRssJobs,
  normalizeImyanyaRssJob,
} from "./imyanya-rss.js";
import { syncImportedJobs } from "./sync-imported-jobs.js";

export async function syncImyanyaJobs({
  dbPool = pool,
  fetchFeed,
  maxAttempts,
} = {}) {
  const sourceJobs = await fetchImyanyaRssJobs({ fetchFeed, maxAttempts });
  const { imported, skipped } = await syncImportedJobs({
    sourceJobs,
    normalizeJob: normalizeImyanyaRssJob,
    dbPool,
  });
  return {
    fetched: sourceJobs.length,
    imported,
    skipped,
  };
}
