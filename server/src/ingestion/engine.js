const RETRIES = 3;
const INITIAL_BACKOFF_MS = 500;

export function stripHtml(value) {
  if (typeof value !== "string") return "";

  return value
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizedUrlKey(value) {
  return value.trim().toLowerCase();
}

function normalizeJob(job, source) {
  if (!job || typeof job !== "object") return null;

  const title = stripHtml(job.title).slice(0, 180);
  const originalUrl = typeof job.url === "string" ? job.url : "";
  let parsedUrl;
  try {
    parsedUrl = new URL(originalUrl);
  } catch {
    return null;
  }
  if (!title || !["http:", "https:"].includes(parsedUrl.protocol)) return null;

  const description = stripHtml(job.description).slice(0, 20_000);
  return {
    ...job,
    title,
    company: stripHtml(job.company).slice(0, 180) || source.name,
    location: stripHtml(job.location).slice(0, 180) || "Not specified",
    description,
    url: originalUrl,
    originalUrl,
    sourceName: source.name,
  };
}

function timeoutError(source, timeoutMs) {
  return new Error(`${source.name} request timed out after ${timeoutMs} ms.`);
}

async function fetchWithRetry(source, {
  timeoutMs,
  sleep,
  logger,
}) {
  let lastError;

  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    const controller = new AbortController();
    let timer;
    try {
      const request = Promise.resolve().then(() => source.adapter({
        url: source.url,
        source,
        signal: controller.signal,
      }));
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(timeoutError(source, timeoutMs));
        }, timeoutMs);
      });
      return await Promise.race([request, timeout]);
    } catch (error) {
      lastError = error;
      if (attempt === RETRIES) break;
      logger.warn(
        `${source.name}: attempt ${attempt + 1} failed; retrying (${error.message}).`,
      );
      await sleep(INITIAL_BACKOFF_MS * (2 ** attempt));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

export async function runEngine({
  sources,
  db,
  logger = console,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  timeoutMs = 15_000,
  sourceDelayMs = 1_000,
} = {}) {
  if (!Array.isArray(sources)) throw new TypeError("sources must be an array.");
  if (!db || typeof db.upsertJobs !== "function") {
    throw new TypeError("db.upsertJobs must be provided.");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive integer.");
  }
  if (!Number.isInteger(sourceDelayMs) || sourceDelayMs < 0) {
    throw new TypeError("sourceDelayMs must be a non-negative integer.");
  }

  const enabledSources = sources.filter((source) => source.enabled);
  const results = [];

  for (let index = 0; index < enabledSources.length; index += 1) {
    const source = enabledSources[index];
    let found = 0;
    let added = 0;
    let failed = 0;
    let errorMessage;

    try {
      const jobs = await fetchWithRetry(source, { timeoutMs, sleep, logger });
      if (!Array.isArray(jobs)) {
        throw new TypeError(`${source.name} adapter must return an array.`);
      }

      found = jobs.length;
      const uniqueJobs = new Map();
      for (const rawJob of jobs) {
        const job = normalizeJob(rawJob, source);
        if (!job) {
          failed += 1;
          continue;
        }
        const key = normalizedUrlKey(job.originalUrl);
        if (!uniqueJobs.has(key)) uniqueJobs.set(key, job);
      }

      try {
        added = await db.upsertJobs([...uniqueJobs.values()]);
      } catch (error) {
        added = Number.isInteger(error.inserted) ? error.inserted : 0;
        failed += Math.max(1, uniqueJobs.size - added);
        throw error;
      }
    } catch (error) {
      if (failed === 0) failed = Math.max(1, found - added);
      errorMessage = error.message;
      logger.error(`${source.name}: ${errorMessage}`);
    }

    const result = {
      source: source.name,
      found,
      new: added,
      failed,
      ...(errorMessage ? { error: errorMessage } : {}),
    };
    results.push(result);
    logger.info(
      `${source.name}: found ${found}, new ${added}, failed ${failed}.`,
    );

    if (index < enabledSources.length - 1 && sourceDelayMs > 0) {
      await sleep(sourceDelayMs);
    }
  }

  return {
    results,
    found: results.reduce((total, result) => total + result.found, 0),
    new: results.reduce((total, result) => total + result.new, 0),
    failed: results.reduce((total, result) => total + result.failed, 0),
  };
}
