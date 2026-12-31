
import { Router } from "express";
import { pool } from "../lib/db.js";
import { authenticate, authenticateAdminBypass, requireRole } from "../middleware/auth.js";
import { slugifyJob, validateJobPayload } from "../lib/job-validation.js";
import { parseJobsCsv } from "../lib/csv-job-import.js";
import { runJobSources } from "../ingestion/run.js";
import { sources } from "../ingestion/sources.js";
import { generateRwandaCsvFromFeeds } from "../ingestion/rss-to-csv.js";
import { parseRssXml } from "../ingestion/adapters/rss.js";
import { filterReliefWebJobs } from "../ingestion/adapters/reliefweb-rss.js";
import { upsertJobsWithPool } from "../ingestion/db-pool.js";
import { getApprovedProviderFromUrl } from "../ingestion/approved-providers.js";
import { enhanceJobsCsv } from "../lib/csv-enhancer.js";
import { findMatchingJob } from "../lib/job-deduplication.js";
import {
  approveJob,
  backfillMissingDescription,
  publishDraftJob,
  publishAllDraftJobs,
} from "../lib/job-publishing.js";

const router = Router();

export function getUnsupportedQueryKeys(query, allowedQuery) {
  return Object.keys(query).filter((key) => !allowedQuery.has(key));
}

const jobColumns = [
  "slug",
  "source_name",
  "external_id",
  "dedup_hash",
  "title",
  "organization",
  "location",
  "location_type",
  "contract_type",
  "category",
  "job_function_primary",
  "job_functions_secondary",
  "sectors",
  "seniority_level",
  "experience_min_years",
  "employment_schedule",
  "country_code",
  "city",
  "duty_station",
  "work_arrangement",
  "remote_eligibility",
  "travel_requirement",
  "relocation",
  "organisation_type",
  "education_requirements",
  "languages",
  "skills",
  "salary_min",
  "salary_max",
  "currency",
  "raw_source_payload",
  "last_synced_at",
  "posted_at",
  "deadline_at",
  "summary",
  "description",
  "image_url",
  "responsibilities",
  "qualifications",
  "official_apply_url",
  "source_url",
  "status",
  "created_by",
];

const responseColumns = [
  "id",
  ...jobColumns.filter((column) =>
    !["external_id", "dedup_hash", "created_by"].includes(column),
  ),
];
const managementColumns = [
  ...responseColumns,
  "review_status",
  "eligibility_status",
  "approved_at",
  "rejection_reason",
];
const columnsForRole = (role) =>
  role === "admin" ? managementColumns : responseColumns;

const approvalSensitiveFields = new Set([
  "title",
  "organization",
  "location",
  "official_apply_url",
  "source_url",
  "deadline_at",
  "summary",
  "description",
  "country_code",
  "city",
]);

function invalidPayload(res, errors) {
  return res.status(400).json({
    error: "Invalid job payload.",
    details: errors,
  });
}

function respondToDatabaseError(error, res, next) {
  if (error.code === "23505") {
    return res.status(409).json({
      error: "A duplicate job or source identifier already exists.",
    });
  }

  return next(error);
}

function isValidHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

// Public job listing and filtering.
router.get("/", async (req, res) => {
  const allowedQuery = new Set([
    "q",
    "location",
    "country",
    "contract_type",
    "job_function",
    "sector",
    "seniority",
    "work_arrangement",
    "organisation_type",
    "date_posted",
    "closing_date",
    "experience_min",
    "salary_min",
    "salary_max",
    "skills",
    "limit",
    "offset",
  ]);

  const unsupportedQueryKeys = getUnsupportedQueryKeys(req.query, allowedQuery);
  if (unsupportedQueryKeys.length) {
    return res.status(400).json({
      error: `Unsupported query parameter: ${unsupportedQueryKeys.join(", ")}`,
    });
  }

  const limit = Number(req.query.limit ?? 50);
  const offset = Number(req.query.offset ?? 0);

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0
  ) {
    return res.status(400).json({
      error: "limit must be 1â€“100 and offset must be a non-negative integer.",
    });
  }

  const stringFields = [
    ["q", 200],
    ["location", 180],
    ["country", 10],
    ["contract_type", 100],
    ["job_function", 120],
    ["seniority", 80],
    ["work_arrangement", 50],
    ["organisation_type", 120],
  ];

  for (const [field, maxLength] of stringFields) {
    const value = req.query[field];

    if (
      value !== undefined &&
      (typeof value !== "string" || value.length > maxLength)
    ) {
      return res.status(400).json({
        error: `${field} must be a string of at most ${maxLength} characters.`,
      });
    }
  }

  const parseArrayParam = (value) => {
    if (typeof value !== "string" || value.trim() === "") {
      return [];
    }

    return value.split(",").map((v) => v.trim()).filter(Boolean);
  };

  const sectors = parseArrayParam(req.query.sector);
  const skills = parseArrayParam(req.query.skills);

  for (const sector of sectors) {
    if (sector.length > 120) {
      return res.status(400).json({
        error: "sector values must be at most 120 characters each.",
      });
    }
  }

  for (const skill of skills) {
    if (skill.length > 120) {
      return res.status(400).json({
        error: "skills values must be at most 120 characters each.",
      });
    }
  }

  const clauses = [
    "status = 'active'",
    "(deadline_at IS NULL OR deadline_at >= NOW())",
    "COALESCE(source_name, '') NOT ILIKE 'We Work Remotely%'",
  ];

  const values = [];

  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (q) {
    values.push(`%${q}%`);
    const qParam = values.length;

    values.push(q);

    clauses.push(
      `(title ILIKE $${qParam}
        OR organization ILIKE $${qParam}
        OR summary ILIKE $${qParam}
        OR skills && ARRAY[$${values.length}::text])`,
    );
  }

  const location =
    typeof req.query.location === "string"
      ? req.query.location.trim()
      : "";

  if (location) {
    values.push(`%${location}%`);
    const locationParam = values.length;

    values.push(location);

    clauses.push(
      `(city ILIKE $${locationParam}
        OR duty_station ILIKE $${locationParam}
        OR location ILIKE $${locationParam}
        OR country_code = $${values.length})`,
    );
  }

  const country =
    typeof req.query.country === "string"
      ? req.query.country.trim()
      : "";

  if (country) {
    values.push(country.toUpperCase());
    clauses.push(`country_code = $${values.length}`);
  }

  const contractType =
    typeof req.query.contract_type === "string"
      ? req.query.contract_type.trim()
      : "";

  if (contractType) {
    values.push(contractType);
    clauses.push(`contract_type = $${values.length}`);
  }

  const jobFunction =
    typeof req.query.job_function === "string"
      ? req.query.job_function.trim()
      : "";

  if (jobFunction) {
    values.push(jobFunction);
    clauses.push(`job_function_primary = $${values.length}`);
  }

  if (sectors.length > 0) {
    values.push(sectors);
    clauses.push(`sectors && $${values.length}::text[]`);
  }

  const seniority =
    typeof req.query.seniority === "string"
      ? req.query.seniority.trim()
      : "";

  if (seniority) {
    values.push(seniority);
    clauses.push(`seniority_level = $${values.length}`);
  }

  const workArrangement =
    typeof req.query.work_arrangement === "string"
      ? req.query.work_arrangement.trim()
      : "";

  if (workArrangement) {
    values.push(workArrangement);
    clauses.push(`work_arrangement = $${values.length}`);
  }

  const orgType =
    typeof req.query.organisation_type === "string"
      ? req.query.organisation_type.trim()
      : "";

  if (orgType) {
    values.push(orgType);
    clauses.push(`organisation_type = $${values.length}`);
  }

  if (skills.length > 0) {
    values.push(skills);
    clauses.push(`skills && $${values.length}::text[]`);
  }

  const experienceMin =
    typeof req.query.experience_min === "string"
      ? req.query.experience_min.trim()
      : "";

  if (experienceMin) {
    const expNum = Number(experienceMin);

    if (!Number.isInteger(expNum) || expNum < 0 || expNum > 50) {
      return res.status(400).json({
        error: "experience_min must be an integer between 0 and 50.",
      });
    }

    values.push(expNum);
    clauses.push(`experience_min_years >= $${values.length}`);
  }

  const salaryMin =
    typeof req.query.salary_min === "string"
      ? req.query.salary_min.trim()
      : "";

  const salaryMax =
    typeof req.query.salary_max === "string"
      ? req.query.salary_max.trim()
      : "";

  if (salaryMin) {
    const minNum = Number(salaryMin);

    if (!Number.isFinite(minNum) || minNum < 0) {
      return res.status(400).json({
        error: "salary_min must be a positive number.",
      });
    }

    values.push(minNum);
    clauses.push(
      `salary_max IS NOT NULL AND salary_max >= $${values.length}`,
    );
  }

  if (salaryMax) {
    const maxNum = Number(salaryMax);

    if (!Number.isFinite(maxNum) || maxNum < 0) {
      return res.status(400).json({
        error: "salary_max must be a positive number.",
      });
    }

    values.push(maxNum);
    clauses.push(
      `salary_min IS NOT NULL AND salary_min <= $${values.length}`,
    );
  }

  const datePosted =
    typeof req.query.date_posted === "string"
      ? req.query.date_posted.trim()
      : "";

  if (datePosted) {
    const days =
      datePosted === "24h" ? 1 :
      datePosted === "3d" ? 3 :
      datePosted === "7d" ? 7 :
      datePosted === "30d" ? 30 :
      null;

    if (days === null) {
      return res.status(400).json({
        error: "date_posted must be one of: 24h, 3d, 7d, 30d.",
      });
    }

    values.push(
      new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    );

    clauses.push(`posted_at >= $${values.length}`);
  }

  const closingDate =
    typeof req.query.closing_date === "string"
      ? req.query.closing_date.trim()
      : "";

  if (closingDate) {
    const days =
      closingDate === "7d" ? 7 :
      closingDate === "14d" ? 14 :
      closingDate === "30d" ? 30 :
      null;

    if (days === null) {
      return res.status(400).json({
        error: "closing_date must be one of: 7d, 14d, 30d.",
      });
    }

    values.push(
      new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
    );

    clauses.push(
      `deadline_at IS NOT NULL AND deadline_at <= $${values.length}`,
    );
  }

  const filter = clauses.join(" AND ");

  const { rows } = await pool.query(
    `SELECT ${responseColumns.join(", ")}, COUNT(*) OVER() AS total_count
     FROM public.jobs
     WHERE ${filter}
     ORDER BY posted_at DESC
     LIMIT $${values.length + 1}
     OFFSET $${values.length + 2}`,
    [...values, limit, offset],
  );

  const total = rows.length ? Number(rows[0].total_count) : 0;
  return res.json({
    jobs: rows.map(({ total_count: _totalCount, ...job }) => job),
    pagination: { limit, offset, total },
  });
});

// Employer and administrator job management.
router.get(
  "/manage",
  authenticateAdminBypass,
  requireRole("employer", "admin"),
  async (req, res) => {
    const isAdmin = req.auth.role === "admin";
    const allowedQuery = new Set(["limit", "offset"]);

    if (Object.keys(req.query).some((key) => !allowedQuery.has(key))) {
      return res.status(400).json({
        error: "Unsupported query parameter.",
      });
    }

    const limit = Number(req.query.limit ?? 100);
    const offset = Number(req.query.offset ?? 0);

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0
    ) {
      return res.status(400).json({
        error: "limit must be 1-100 and offset must be a non-negative integer.",
      });
    }

    const columns = isAdmin
      ? managementColumns
      : responseColumns;
    const values = isAdmin ? [] : [req.auth.id];
    const where = isAdmin ? "" : "WHERE created_by = $1";
    const limitParameter = values.length + 1;
    const offsetParameter = values.length + 2;

    const { rows } = await pool.query(
      `SELECT ${columns.join(", ")}, COUNT(*) OVER() AS total_count
       FROM public.jobs
       ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT $${limitParameter}
       OFFSET $${offsetParameter}`,
      [...values, limit, offset],
    );

    const total = rows.length ? Number(rows[0].total_count) : 0;
    return res.json({
      jobs: rows.map(({ total_count: _totalCount, ...job }) => job),
      pagination: { limit, offset, total },
    });
  },
);

// Import jobs from configured sources.
router.post(
  "/ingest",
  authenticateAdminBypass,
  requireRole("admin"),
  async (_req, res) => {
    const result = await runJobSources({ sourceList: sources });
    const unavailable = sources
      .filter((source) => !source.enabled)
      .map(({ name, reason }) => ({ source: name, reason }));

    return res.json({
      message: "Rwanda/NGO job source import complete.",
      ...result,
      unavailable,
    });
  },
);

// Import jobs from the configured Rwanda-focused provider registry.
router.post(
  "/ingest/rwanda-sources",
  authenticateAdminBypass,
  requireRole("admin"),
  async (_req, res) => {
    const result = await runJobSources({
      sourceList: sources,
      db: { upsertJobs: upsertJobsWithPool },
    });
    const unavailable = sources
      .filter((source) => !source.enabled)
      .map(({ name, reason }) => ({ source: name, reason }));

    return res.json({
      message: "Rwanda job source import complete.",
      ...result,
      unavailable,
    });
  },
);

router.get("/cron/collect-reliefweb", async (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization || "";
  if (!secret || authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized cron request." });
  }

  try {
    const reliefWeb = sources.find(({ name }) => name === "ReliefWeb");
    const result = await runJobSources({
      sourceList: reliefWeb ? [reliefWeb] : [],
      db: { upsertJobs: upsertJobsWithPool },
    });
    return res.json({ message: "ReliefWeb collection complete.", ...result });
  } catch (error) {
    return next(error);
  }
});

router.post(
  "/import-rss-xml",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res, next) => {
    const xml = req.body?.xml;
    if (typeof xml !== "string" || !xml.trim()) {
      return res.status(400).json({ error: "Provide an RSS/XML feed file." });
    }

    try {
      const source = { name: "ReliefWeb" };
      const parsedJobs = await parseRssXml(xml, source);
      const eligibleJobs = filterReliefWebJobs(parsedJobs)
        .filter((job) => getApprovedProviderFromUrl(job.url)?.name === "ReliefWeb")
        .map((job) => ({
          ...job,
          sourceName: "ReliefWeb",
          originalUrl: job.url,
        }));
      const imported = await upsertJobsWithPool(eligibleJobs);
      const skipped = eligibleJobs.length - imported;
      return res.json({
        imported,
        skipped,
        failed: 0,
        results: [{
          row: 1,
          title: `ReliefWeb XML: ${eligibleJobs.length} entries`,
          imported: imported > 0,
          skipped: imported === 0,
          ...(imported === 0 ? { reason: "No new Rwanda-eligible entries were imported." } : {}),
        }],
      });
    } catch (error) {
      return next(error);
    }
  },
);

router.post(
  "/generate-csv-from-feeds",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res) => {
    try {
      const result = await generateRwandaCsvFromFeeds(req.body?.feeds);
      return res.json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  },
);

router.post(
  "/enhance-csv",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res) => {
    try {
      const result = enhanceJobsCsv(req.body?.csv);
      return res.json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  },
);

// Import administrator-provided CSV listings as drafts.
router.post(
  "/import-csv",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res, next) => {
    let records;
    try {
      records = parseJobsCsv(req.body?.csv, {
        defaultSourceName: req.body?.sourceName,
      });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    const results = [];
    for (const {
      row,
      title: rowTitle,
      job,
      error: csvError,
      skipped,
      skipReason,
      eligibilityStatus,
      eligibilityReason,
      reviewReasons = [],
    } of records) {
      const reportTitle = rowTitle || job?.title || `CSV row ${row}`;
      if (csvError) {
        results.push({ row, title: reportTitle, imported: false, error: csvError });
        continue;
      }
      if (skipped) {
        results.push({ row, title: reportTitle, imported: false, skipped: true, reason: skipReason });
        continue;
      }

      const parsed = validateJobPayload(job, { allowMissingApplyUrl: true });
      if (parsed.errors.length) {
        results.push({ row, title: reportTitle, imported: false, error: parsed.errors.join(" ") });
        continue;
      }

      const data = parsed.data;
      const valuesByColumn = {
        ...data,
        slug: data.slug || slugifyJob(`${data.title} ${data.location}`),
        external_id: null,
        dedup_hash: null,
        posted_at: new Date().toISOString(),
        responsibilities: data.responsibilities ?? [],
        qualifications: data.qualifications ?? [],
        description: data.description ?? null,
        image_url: data.image_url ?? null,
        source_url: data.source_url ?? null,
        status: "draft",
        created_by: req.auth.id,
      };

      try {
        const matchingJob = await findMatchingJob(pool, valuesByColumn);
        if (matchingJob) {
          const updatedJob = matchingJob.description?.trim()
            ? null
            : await backfillMissingDescription(
              matchingJob.id,
              valuesByColumn.description,
            );
          if (updatedJob) {
            results.push({
              row,
              title: reportTitle,
              imported: false,
              updated: true,
              eligibilityStatus,
              eligibilityReason,
              job: updatedJob,
            });
            continue;
          }
          results.push({ row, title: reportTitle, imported: false, error: "A matching job listing already exists." });
          continue;
        }

        const values = jobColumns.map((column) => valuesByColumn[column] ?? null);
        const placeholders = values.map((_, index) => `$${index + 1}`);
        const { rows } = await pool.query(
          `INSERT INTO public.jobs (${jobColumns.join(", ")})
           VALUES (${placeholders.join(", ")})
           RETURNING ${responseColumns.join(", ")}`,
          values,
        );
        results.push({
          row,
          title: reportTitle,
          imported: true,
          eligibilityStatus,
          eligibilityReason,
          reviewRequired: reviewReasons.length > 0,
          reviewReasons,
          job: rows[0],
        });
      } catch (error) {
        if (error.code === "23505") {
          results.push({ row, title: reportTitle, imported: false, error: "A matching job listing already exists." });
          continue;
        }
        return next(error);
      }
    }

    const imported = results.filter((result) => result.imported).length;
    const updated = results.filter((result) => result.updated).length;
    const skipped = results.filter((result) => result.skipped).length;
    const reviewRequired = results.filter((result) =>
      result.imported && result.reviewRequired,
    ).length;
    return res.status(200).json({
      imported,
      updated,
      skipped,
      reviewRequired,
      failed: results.length - imported - updated - skipped,
      results: results.map(({
        row,
        title,
        imported: wasImported,
        updated: wasUpdated,
        skipped: wasSkipped,
        eligibilityStatus,
        eligibilityReason,
        reviewRequired: needsReview,
        reviewReasons,
        reason,
        error,
      }) => ({
        row,
        title,
        imported: wasImported,
        updated: Boolean(wasUpdated),
        skipped: Boolean(wasSkipped),
        ...(eligibilityStatus ? { eligibilityStatus } : {}),
        ...(eligibilityReason ? { eligibilityReason } : {}),
        ...(needsReview ? { reviewRequired: true, reviewReasons } : {}),
        ...(reason ? { reason } : {}),
        ...(error ? { error } : {}),
      })),
    });
  },
);

// Approve a job after an administrator verifies its Rwanda eligibility.
router.post(
  "/:slug/approve",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res, next) => {
    const { eligibility_status, evidence } = req.body || {};

    if (
      !["rwanda_based", "rwanda_eligible"].includes(eligibility_status)
    ) {
      return res.status(400).json({
        error: "A valid Rwanda eligibility status is required.",
      });
    }

    if (
      !evidence ||
      typeof evidence !== "object" ||
      Array.isArray(evidence) ||
      !isValidHttpsUrl(evidence.sourceUrl) ||
      typeof evidence.reason !== "string" ||
      !evidence.reason.trim()
    ) {
      return res.status(400).json({
        error: "Provide an HTTPS evidence source URL and an explanation.",
      });
    }

    try {
      const job = await approveJob(
        req.params.slug,
        req.auth.id,
        eligibility_status,
        evidence,
      );

      return res.json({
        message: "Job approved for publication.",
        job,
      });
    } catch (error) {
      if (
        error.message === "A confirmed Rwanda eligibility status is required." ||
        error.message === "Eligibility evidence must be an object." ||
        error.message ===
          "Job not found or it does not meet the approval requirements."
      ) {
        return res.status(400).json({ error: error.message });
      }

      return next(error);
    }
  },
);

router.post(
  "/:slug/publish",
  authenticateAdminBypass,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const job = await publishDraftJob(req.params.slug);
      return res.json({
        message: "Job published.",
        job,
      });
    } catch (error) {
      if (
        error.message ===
        "Job not found or it does not meet the publication requirements."
      ) {
        return res.status(400).json({ error: error.message });
      }

      return next(error);
    }
  },
);

// Publish only approved, verified, unchanged Rwanda-eligible jobs.
router.post(
  "/publish-all",
  authenticateAdminBypass,
  requireRole("admin"),
  async (_req, res) => {
    const published = await publishAllDraftJobs();

    return res.json({
      message: "Approved and verified Rwanda-eligible jobs published.",
      published,
    });
  },
);

// Public job details.
router.get("/:slug", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${responseColumns.join(", ")}
     FROM public.jobs
     WHERE slug = $1
       AND status = 'active'
       AND COALESCE(source_name, '') NOT ILIKE 'We Work Remotely%'`,
    [req.params.slug],
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: "Job not found." });
  }

  return res.json({ job: rows[0] });
});

// Create a new employer or administrator submission.
router.post(
  "/",
  authenticateAdminBypass,
  requireRole("employer", "admin"),
  async (req, res, next) => {
    const parsed = validateJobPayload(req.body);

    if (parsed.errors.length) {
      return invalidPayload(res, parsed.errors);
    }

    if (parsed.data.status === "active") {
      return res.status(400).json({
        error: "Jobs must go through the approval workflow before publication.",
      });
    }

    if (parsed.data.status && req.auth.role !== "admin") {
      return res.status(403).json({
        error: "Only administrators can set a job status.",
      });
    }

    const data = parsed.data;

    const valuesByColumn = {
      ...data,
      slug: data.slug || slugifyJob(`${data.title} ${data.location}`),
      source_name: data.source_name || "Employer submission",
      external_id: data.external_id ?? null,
      dedup_hash: data.dedup_hash ?? null,
      posted_at: new Date().toISOString(),
      responsibilities: data.responsibilities ?? [],
      qualifications: data.qualifications ?? [],
      description: data.description ?? null,
      image_url: data.image_url ?? null,
      source_url: data.source_url ?? null,
      status: "draft",
      created_by: req.auth.id,
    };

    if (await findMatchingJob(pool, valuesByColumn)) {
      return res.status(409).json({
        error:
          "A duplicate job with the same source URL or title and organization already exists.",
      });
    }

    const columns = jobColumns;
    const values = columns.map(
      (column) => valuesByColumn[column] ?? null,
    );
    const placeholders = columns.map(
      (_, index) => `$${index + 1}`,
    );

    try {
      const { rows } = await pool.query(
        `INSERT INTO public.jobs (${columns.join(", ")})
         VALUES (${placeholders.join(", ")})
         RETURNING ${columnsForRole(req.auth.role).join(", ")}`,
        values,
      );

      return res.status(201).json({ job: rows[0] });
    } catch (error) {
      return respondToDatabaseError(error, res, next);
    }
  },
);

// Update an existing job.
router.patch(
  "/:slug",
  authenticateAdminBypass,
  requireRole("employer", "admin"),
  async (req, res, next) => {
    const parsed = validateJobPayload(req.body, {
      partial: true,
      allowSlug: false,
    });

    if (parsed.errors.length) {
      return invalidPayload(res, parsed.errors);
    }

    if (parsed.data.status === "active") {
      return res.status(400).json({
        error: "Use the approval workflow to publish a job.",
      });
    }

    if (parsed.data.status && req.auth.role !== "admin") {
      return res.status(403).json({
        error: "Only administrators can set a job status.",
      });
    }

    const { rows: existing } = await pool.query(
      `SELECT
         created_by,
         status,
         review_status,
         source_name,
         external_id,
         title,
         organization,
         source_url
       FROM public.jobs
       WHERE slug = $1`,
      [req.params.slug],
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: "Job not found." });
    }

    if (
      req.auth.role !== "admin" &&
      (
        existing[0].created_by !== req.auth.id ||
        existing[0].status !== "draft"
      )
    ) {
      return res.status(403).json({
        error: "Employers can only update their own draft jobs.",
      });
    }

    const candidate = {
      ...existing[0],
      ...parsed.data,
    };

    if (
      await findMatchingJob(pool, candidate, {
        excludeSlug: req.params.slug,
      })
    ) {
      return res.status(409).json({
        error:
          "A duplicate job with the same source URL or title and organization already exists.",
      });
    }

    const fields = Object.keys(parsed.data);
    const values = fields.map((field) => parsed.data[field]);

    const assignments = fields.map(
      (field, index) => `${field} = $${index + 1}`,
    );

    const changesApprovalContent = fields.some((field) =>
      approvalSensitiveFields.has(field),
    );

    // Content edits invalidate any previous approval.
    if (
      req.auth.role === "admin" &&
      changesApprovalContent &&
      existing[0].review_status === "approved"
    ) {
      assignments.push(
        "status = 'draft'",
        "review_status = 'pending'",
        "eligibility_status = 'unconfirmed'",
        "approved_at = NULL",
        "approved_by = NULL",
        "approval_content_hash = NULL",
      );
    }

    values.push(req.params.slug);

    try {
      const { rows } = await pool.query(
        `UPDATE public.jobs
         SET ${assignments.join(", ")},
             updated_at = NOW()
         WHERE slug = $${values.length}
         RETURNING ${columnsForRole(req.auth.role).join(", ")}`,
        values,
      );

      return res.json({ job: rows[0] });
    } catch (error) {
      return respondToDatabaseError(error, res, next);
    }
  },
);

// Delete a job.
router.delete(
  "/:slug",
  authenticateAdminBypass,
  requireRole("employer", "admin"),
  async (req, res) => {
    const { rows: existing } = await pool.query(
      `SELECT created_by, status
       FROM public.jobs
       WHERE slug = $1`,
      [req.params.slug],
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: "Job not found." });
    }

    if (
      req.auth.role !== "admin" &&
      (
        existing[0].created_by !== req.auth.id ||
        existing[0].status !== "draft"
      )
    ) {
      return res.status(403).json({
        error: "Employers can only delete their own draft jobs.",
      });
    }

    await pool.query(
      "DELETE FROM public.jobs WHERE slug = $1",
      [req.params.slug],
    );

    return res.status(204).end();
  },
);

export default router;
