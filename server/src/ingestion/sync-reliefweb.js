import { pool } from "../lib/db.js";
import {
  fetchReliefWebRssJobs,
  normalizeReliefWebRssJob,
} from "./reliefweb-rss.js";
import { syncImportedJobs } from "./sync-imported-jobs.js";

export async function syncReliefWebJobs({
  dbPool = pool,
  fetchFeed,
} = {}) {
  const sourceJobs = await fetchReliefWebRssJobs({ fetchFeed });
  const { imported, skipped } = await syncImportedJobs({
    sourceJobs,
    normalizeJob: normalizeReliefWebRssJob,
    dbPool,
  });
  return {
    fetched: sourceJobs.length,
    imported,
    skipped,
    imagesFound: sourceJobs.filter((job) => job.imageUrl).length,
  };
}
