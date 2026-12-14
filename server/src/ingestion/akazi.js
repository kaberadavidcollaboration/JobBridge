import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { pool } from "../lib/db.js";
import { validateJobPayload } from "../lib/job-validation.js";
import { syncImportedJobs } from "./sync-imported-jobs.js";

const execFile = promisify(execFileCallback);
const scraperPath = fileURLToPath(new URL("../../scripts/scrape_akazi_jobs.py", import.meta.url));

export async function fetchAkaziJobs() {
  const python = process.platform === "win32" ? "python" : "python3";
  try {
    const { stdout } = await execFile(python, [scraperPath], {
      timeout: 180_000,
      maxBuffer: 2_000_000,
      windowsHide: true,
    });
    const jobs = JSON.parse(stdout);
    if (!Array.isArray(jobs)) throw new Error("The Akazi scraper did not return a job list.");
    return jobs;
  } catch (error) {
    const details = error.stderr?.trim() || error.message;
    throw new Error(`Could not fetch Akazi Rwanda jobs: ${details}`);
  }
}

export async function syncAkaziJobs({ dbPool = pool, fetchJobs = fetchAkaziJobs } = {}) {
  const sourceJobs = await fetchJobs();
  const result = await syncImportedJobs({
    sourceJobs,
    normalizeJob: (job) => {
      const { posted_at: postedAt, ...payload } = job;
      const validated = validateJobPayload(payload);
      return validated.data ? { ...validated.data, posted_at: postedAt } : null;
    },
    dbPool,
  });
  return { fetched: sourceJobs.length, ...result };
}
