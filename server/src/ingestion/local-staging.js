import { assessRwandaEligibility } from "./rwanda-eligibility.js";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../.jobbridge-local/staging.json",
);

async function readStore(filePath) {
  try {
    const content = await readFile(filePath, "utf8");
    const data = JSON.parse(content);

    if (data.version !== 1 || !Array.isArray(data.jobs)) {
      throw new Error("Local staging file has an invalid format.");
    }

    return data;
  } catch (error) {
    if (error.code === "ENOENT") {
      return { version: 1, jobs: [] };
    }

    throw error;
  }
}

async function writeStore(filePath, data) {
  await mkdir(dirname(filePath), { recursive: true });

  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;

  try {
    await writeFile(
      temporaryPath,
      JSON.stringify(data, null, 2),
      "utf8",
    );

    await rename(temporaryPath, filePath);
  } catch (error) {
    throw error;
  }
}

function normalizeUrl(url) {
  return typeof url === "string" ? url.trim().toLowerCase() : "";
}

function createJobId(url) {
  return createHash("sha256")
    .update(normalizeUrl(url))
    .digest("hex");
}

export function createLocalStagingStore({
  filePath = DEFAULT_FILE,
} = {}) {
  return {
    async upsertJobs(incomingJobs) {
      if (!Array.isArray(incomingJobs)) {
        throw new TypeError("incomingJobs must be an array.");
      }

      const store = await readStore(filePath);
      const existingByUrl = new Map(
        store.jobs.map((job) => [normalizeUrl(job.originalUrl), job]),
      );

      let added = 0;


for (const incoming of incomingJobs) {
  const jobWithEligibility = {
    ...incoming,
    rwandaEligibility: assessRwandaEligibility(incoming),
  };

  const url = normalizeUrl(
    jobWithEligibility.originalUrl || jobWithEligibility.url,
  );

  if (!url) continue;

  const existing = existingByUrl.get(url);

  if (existing) {
    const hasChanged = Object.entries(jobWithEligibility).some(
      ([key, value]) =>
        JSON.stringify(existing[key] ?? null) !==
        JSON.stringify(value ?? null),
    );

    Object.assign(existing, jobWithEligibility, {
      id: existing.id,
      reviewStatus: hasChanged ? "pending" : existing.reviewStatus,
      importedAt: existing.importedAt,
      updatedAt: new Date().toISOString(),
      approvedAt: hasChanged ? undefined : existing.approvedAt,
      publishedAt: existing.publishedAt,
      publishedJobId: existing.publishedJobId,
      publicationStatus:
        hasChanged && existing.publishedJobId
          ? "review_required"
          : existing.publicationStatus,
    });

    continue;
  }

  const now = new Date().toISOString();

  const record = {
    ...jobWithEligibility,
    id: createJobId(url),
    originalUrl: jobWithEligibility.originalUrl || jobWithEligibility.url,
    reviewStatus: "pending",
    importedAt: now,
    updatedAt: now,
  };

  store.jobs.push(record);
  existingByUrl.set(url, record);
  added += 1;
}


      await writeStore(filePath, store);

      return added;
    },

    async getJobs() {
      const store = await readStore(filePath);
      return store.jobs;
    },
    async getPublishableJobs() {
      const store = await readStore(filePath);
      const now = Date.now();

      return store.jobs.filter((job) => {
        const eligibility = job.rwandaEligibility?.status;

        const confirmedEligibility =
          eligibility === "rwanda_based" ||
          eligibility === "rwanda_eligible";

        const validApplicationUrl =
          typeof job.officialApplyUrl === "string" &&
          /^https:\/\//i.test(job.officialApplyUrl);

        const validDeadline =
          !job.deadlineAt ||
          (
            !Number.isNaN(Date.parse(job.deadlineAt)) &&
            Date.parse(job.deadlineAt) >= now
          );

        return (
          job.reviewStatus === "approved" &&
          confirmedEligibility &&
          validApplicationUrl &&
          validDeadline &&
          job.publicationStatus !== "review_required"
        );
      });
    },
  };
}
