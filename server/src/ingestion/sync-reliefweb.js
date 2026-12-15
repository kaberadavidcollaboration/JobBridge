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
  const rwandaJobs = sourceJobs.filter((job) =>
    normalizeReliefWebRssJob(job) !== null,
  );
  const { imported, skipped } = await syncImportedJobs({
    sourceJobs: rwandaJobs,
    normalizeJob: normalizeReliefWebRssJob,
    dbPool,
  });
  return {
    fetched: rwandaJobs.length,
    imported,
    skipped,
    imagesFound: rwandaJobs.filter((job) => job.imageUrl).length,
  };
}
