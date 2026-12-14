const requiredFields = [
  "title",
  "organization",
  "location",
  "location_type",
  "contract_type",
  "category",
  "summary",
  "official_apply_url",
];

const stringLimits = {
  title: 180,
  organization: 180,
  location: 180,
  location_type: 100,
  contract_type: 100,
  category: 120,
  summary: 5_000,
  description: 20_000,
  source_name: 180,
  external_id: 255,
  dedup_hash: 255,
  slug: 180,
};

const arrayFields = ["responsibilities", "qualifications"];
const allowedFields = new Set([
  ...Object.keys(stringLimits),
  ...arrayFields,
  "official_apply_url",
  "source_url",
  "image_url",
  "deadline_at",
  "status",
]);

export function slugifyJob(value) {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 180)
    .replace(/-$/g, "");
  return slug || "job";
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function validateJobPayload(input, { partial = false, allowSlug = true } = {}) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { data: null, errors: ["Request body must be an object."] };
  }

  for (const key of Object.keys(input)) {
    if (!allowedFields.has(key) || (key === "slug" && !allowSlug)) {
      errors.push(`Unexpected field: ${key}.`);
    }
  }

  if (partial && Object.keys(input).length === 0) {
    errors.push("At least one field must be provided.");
  }

  const data = {};
  const fields = Object.keys(stringLimits).filter((field) => allowSlug || field !== "slug");
  for (const field of fields) {
    const value = input[field];
    if (value === undefined) {
      if (!partial && requiredFields.includes(field)) errors.push(`${field} is required.`);
      continue;
    }
    if (value === null && ["external_id", "dedup_hash"].includes(field)) {
      data[field] = null;
      continue;
    }
    if (field === "description") {
      if (typeof value !== "string" || value.length > stringLimits[field]) {
        errors.push(`description must be a string of at most ${stringLimits[field]} characters.`);
        continue;
      }
      data[field] = value.trim();
      continue;
    }
    if (typeof value !== "string" || value.trim().length === 0 || value.length > stringLimits[field]) {
      errors.push(`${field} must be a non-empty string of at most ${stringLimits[field]} characters.`);
      continue;
    }
    if (field === "slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
      errors.push("slug must contain lowercase letters, numbers, and single hyphens only.");
      continue;
    }
    data[field] = value.trim();
  }

  for (const field of ["official_apply_url", "source_url"]) {
    const value = input[field];
    if (value === undefined) {
      if (!partial && field === "official_apply_url") errors.push("official_apply_url is required.");
      continue;
    }
    if (value === null && field === "source_url") {
      data[field] = null;
    } else if (typeof value !== "string" || !isHttpsUrl(value)) {
      errors.push(`${field} must be a valid HTTPS URL.`);
    } else {
      data[field] = value;
    }
  }

  if (input.image_url !== undefined) {
    if (input.image_url === null || input.image_url === "") {
      data.image_url = null;
    } else if (typeof input.image_url !== "string" || !isHttpsUrl(input.image_url)) {
      errors.push("image_url must be a valid HTTPS URL or null.");
    } else {
      data.image_url = input.image_url;
    }
  }

  for (const field of arrayFields) {
    const value = input[field];
    if (value === undefined) continue;
    if (!Array.isArray(value) || value.length > 30 || value.some((item) =>
      typeof item !== "string" || item.trim().length === 0 || item.length > 1_000,
    )) {
      errors.push(`${field} must be an array of up to 30 non-empty strings, each at most 1,000 characters.`);
      continue;
    }
    data[field] = value.map((item) => item.trim());
  }

  if (input.deadline_at !== undefined) {
    if (input.deadline_at === null) {
      data.deadline_at = null;
    } else if (typeof input.deadline_at !== "string" || Number.isNaN(Date.parse(input.deadline_at))) {
      errors.push("deadline_at must be a valid date string or null.");
    } else {
      data.deadline_at = new Date(input.deadline_at).toISOString();
    }
  }

  if (input.status !== undefined) {
    if (!["draft", "active", "closed"].includes(input.status)) {
      errors.push("status must be draft, active, or closed.");
    } else {
      data.status = input.status;
    }
  }

  return { data: errors.length ? null : data, errors };
}
