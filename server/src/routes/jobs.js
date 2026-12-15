import { Router } from "express";
import { pool } from "../lib/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { slugifyJob, validateJobPayload } from "../lib/job-validation.js";
import { syncReliefWebApiJobs } from "../ingestion/sync-reliefweb-api.js";
import { syncAkaziJobs } from "../ingestion/akazi.js";
import { syncImyanyaJobs } from "../ingestion/sync-imyanya.js";
import { syncReliefWebRssJobs } from "../ingestion/sync-reliefweb-rss.js";
import { findMatchingJob } from "../lib/job-deduplication.js";
import { publishAllDraftJobs } from "../lib/job-publishing.js";

const router = Router();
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

function invalidPayload(res, errors) {
  return res.status(400).json({ error: "Invalid job payload.", details: errors });
}

function respondToDatabaseError(error, res, next) {
  if (error.code === "23505") {
    return res.status(409).json({ error: "A duplicate job or source identifier already exists." });
  }
  return next(error);
}

router.get("/", async (req, res) => {
  const allowedQuery = new Set(["q", "location", "contract_type", "limit", "offset"]);
  if (Object.keys(req.query).some((key) => !allowedQuery.has(key))) {
    return res.status(400).json({ error: "Unsupported query parameter." });
  }

  const limit = Number(req.query.limit ?? 50);
  const offset = Number(req.query.offset ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isInteger(offset) || offset < 0) {
    return res.status(400).json({ error: "limit must be 1–100 and offset must be a non-negative integer." });
  }

  for (const [field, maxLength] of [["q", 200], ["location", 180], ["contract_type", 100]]) {
    const value = req.query[field];
    if (value !== undefined && (typeof value !== "string" || value.length > maxLength)) {
      return res.status(400).json({ error: `${field} must be a string of at most ${maxLength} characters.` });
    }
  }

  const clauses = ["status = 'active'", "(deadline_at IS NULL OR deadline_at >= NOW())"];
  const values = [];
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const location = typeof req.query.location === "string" ? req.query.location.trim() : "";
  const contractType = typeof req.query.contract_type === "string" ? req.query.contract_type.trim() : "";

  if (q) {
    values.push(`%${q}%`);
    clauses.push(`(title ILIKE $${values.length} OR organization ILIKE $${values.length} OR summary ILIKE $${values.length})`);
  }
  if (location) {
    values.push(location);
    clauses.push(`location_type = $${values.length}`);
  }
  if (contractType) {
    values.push(contractType);
    clauses.push(`contract_type = $${values.length}`);
  }

  const filter = clauses.join(" AND ");
  const { rows } = await pool.query(
    `SELECT ${responseColumns.join(", ")} FROM public.jobs
     WHERE ${filter} ORDER BY posted_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, offset],
  );
  return res.json({ jobs: rows, pagination: { limit, offset } });
});

router.get("/manage", authenticate, requireRole("employer", "admin"), async (req, res) => {
  const isAdmin = req.auth.role === "admin";
  const { rows } = await pool.query(
    `SELECT ${responseColumns.join(", ")} FROM public.jobs
     ${isAdmin ? "" : "WHERE created_by = $1"}
     ORDER BY created_at DESC LIMIT 100`,
    isAdmin ? [] : [req.auth.id],
  );
  return res.json({ jobs: rows });
});

router.post("/ingest/reliefweb", authenticate, requireRole("admin"), async (_req, res) => {
  const result = await syncReliefWebApiJobs();
  return res.json({ message: "ReliefWeb API import complete.", ...result });
});

router.post("/ingest/akazi", authenticate, requireRole("admin"), async (_req, res) => {
  const result = await syncAkaziJobs();
  return res.json({ message: "Akazi Rwanda import complete.", ...result });
});

router.post("/ingest/imyanya", authenticate, requireRole("admin"), async (_req, res) => {
  const result = await syncImyanyaJobs();
  return res.json({ message: "Imyanya RSS import complete.", ...result });
});

router.post("/ingest/reliefweb-rss", authenticate, requireRole("admin"), async (_req, res) => {
  const result = await syncReliefWebRssJobs();
  return res.json({ message: "ReliefWeb RSS import complete.", ...result });
});
router.post("/publish-all", authenticate, requireRole("admin"), async (_req, res) => {
  const published = await publishAllDraftJobs();
  return res.json({ message: "Eligible draft jobs published.", published });
});

router.get("/:slug", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${responseColumns.join(", ")} FROM public.jobs
     WHERE slug = $1 AND status = 'active'`,
    [req.params.slug],
  );
  if (rows.length === 0) return res.status(404).json({ error: "Job not found." });
  return res.json({ job: rows[0] });
});

router.post("/", authenticate, requireRole("employer", "admin"), async (req, res, next) => {
  const parsed = validateJobPayload(req.body);
  if (parsed.errors.length) return invalidPayload(res, parsed.errors);
  if (parsed.data.status && req.auth.role !== "admin") {
    return res.status(403).json({ error: "Only administrators can set a job status." });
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
    status: req.auth.role === "admin" ? (data.status || "draft") : "draft",
    created_by: req.auth.id,
  };
  if (await findMatchingJob(pool, valuesByColumn)) {
    return res.status(409).json({ error: "A duplicate job with the same source URL or title and organization already exists." });
  }
  const columns = jobColumns;
  const values = columns.map((column) => valuesByColumn[column] ?? null);
  const placeholders = columns.map((_, index) => `$${index + 1}`);

  try {
    const { rows } = await pool.query(
      `INSERT INTO public.jobs (${columns.join(", ")})
       VALUES (${placeholders.join(", ")})
       RETURNING ${responseColumns.join(", ")}`,
      values,
    );
    return res.status(201).json({ job: rows[0] });
  } catch (error) {
    return respondToDatabaseError(error, res, next);
  }
});

router.patch("/:slug", authenticate, requireRole("employer", "admin"), async (req, res, next) => {
  const parsed = validateJobPayload(req.body, { partial: true, allowSlug: false });
  if (parsed.errors.length) return invalidPayload(res, parsed.errors);
  if (parsed.data.status && req.auth.role !== "admin") {
    return res.status(403).json({ error: "Only administrators can set a job status." });
  }

  const { rows: existing } = await pool.query(
    `SELECT created_by, status, source_name, external_id, title, organization, source_url
     FROM public.jobs WHERE slug = $1`,
    [req.params.slug],
  );
  if (existing.length === 0) return res.status(404).json({ error: "Job not found." });
  if (req.auth.role !== "admin" &&
      (existing[0].created_by !== req.auth.id || existing[0].status !== "draft")) {
    return res.status(403).json({ error: "Employers can only update their own draft jobs." });
  }
  const candidate = { ...existing[0], ...parsed.data };
  if (await findMatchingJob(pool, candidate, { excludeSlug: req.params.slug })) {
    return res.status(409).json({ error: "A duplicate job with the same source URL or title and organization already exists." });
  }

  const fields = Object.keys(parsed.data);
  const values = fields.map((field) => parsed.data[field]);
  const assignments = fields.map((field, index) => `${field} = $${index + 1}`);
  values.push(req.params.slug);

  try {
    const { rows } = await pool.query(
      `UPDATE public.jobs SET ${assignments.join(", ")}, updated_at = NOW()
       WHERE slug = $${values.length}
       RETURNING ${responseColumns.join(", ")}`,
      values,
    );
    return res.json({ job: rows[0] });
  } catch (error) {
    return respondToDatabaseError(error, res, next);
  }
});

router.delete("/:slug", authenticate, requireRole("employer", "admin"), async (req, res) => {
  const { rows: existing } = await pool.query(
    "SELECT created_by, status FROM public.jobs WHERE slug = $1",
    [req.params.slug],
  );
  if (existing.length === 0) return res.status(404).json({ error: "Job not found." });
  if (req.auth.role !== "admin" &&
      (existing[0].created_by !== req.auth.id || existing[0].status !== "draft")) {
    return res.status(403).json({ error: "Employers can only delete their own draft jobs." });
  }

  await pool.query("DELETE FROM public.jobs WHERE slug = $1", [req.params.slug]);
  return res.status(204).end();
});

export default router;
