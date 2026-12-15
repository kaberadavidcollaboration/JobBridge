import { pool } from "../lib/db.js";
import {
  fetchReliefWebRssJobs,
  normalizeReliefWebRssJob,
} from "./reliefweb-rss.js";
import { syncImportedJobs } from "./sync-imported-jobs.js";

export async function syncReliefWebRssJobs({
  dbPool = pool,
  fetchFeed,
  maxAttempts,
} = {}) {
  const sourceJobs = await fetchReliefWebRssJobs({
    fetchFeed,
    maxAttempts,
  });

  const { imported, skipped } = await syncImportedJobs({
    sourceJobs,
    normalizeJob: normalizeReliefWebRssJob,
    dbPool,
  });

  return {
    fetched: sourceJobs.length,
    imported,
    skipped,
  };
}
