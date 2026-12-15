import { pool } from "../lib/db.js";
import {
  fetchRwandaReliefWebJobs,
  normalizeReliefWebJob,
} from "./reliefweb.js";
import { syncImportedJobs } from "./sync-imported-jobs.js";

export async function syncReliefWebApiJobs({
  dbPool = pool,
  fetchJobs = () => fetchRwandaReliefWebJobs({
    appname: process.env.RELIEFWEB_APPNAME,
  }),
} = {}) {
  const sourceJobs = await fetchJobs();
  const result = await syncImportedJobs({
    sourceJobs,
    normalizeJob: normalizeReliefWebJob,
    dbPool,
  });
  return { fetched: sourceJobs.length, ...result };
}
