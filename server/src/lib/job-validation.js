import { JOB_FUNCTIONS, SECTORS, SENIORITY_LEVELS, CONTRACT_TYPES, WORK_ARRANGEMENTS, REMOTE_ELIGIBILITY, TRAVEL_REQUIREMENTS, RELOCATION_OPTIONS, ORGANISATION_TYPES, EDUCATION_LEVELS, LANGUAGE_PROFICIENCIES, EMPLOYMENT_SCHEDULES } from "./taxonomy.js";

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
  job_function_primary: 120,
  seniority_level: 80,
  employment_schedule: 50,
  country_code: 10,
  city: 180,
  duty_station: 180,
  work_arrangement: 50,
  remote_eligibility: 50,
  travel_requirement: 50,
  relocation: 50,
  organisation_type: 120,
  education_requirements: 120,
  currency: 10,
};

const arrayFields = ["responsibilities", "qualifications", "job_functions_secondary", "sectors", "skills"];
const allowedFields = new Set([
  ...Object.keys(stringLimits),
  ...arrayFields,
  "official_apply_url",
  "source_url",
  "image_url",
  "deadline_at",
  "status",
  "experience_min_years",
  "salary_min",
  "salary_max",
  "languages",
  "raw_source_payload",
  "last_synced_at",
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

export function validateJobPayload(input, {
  partial = false,
  allowSlug = true,
  allowMissingApplyUrl = false,
} = {}) {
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
      const applyUrlMayBeMissing = field === "official_apply_url" && allowMissingApplyUrl;
      if (!partial && requiredFields.includes(field) && !applyUrlMayBeMissing) {
        errors.push(`${field} is required.`);
      }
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
      if (!partial && field === "official_apply_url" && !allowMissingApplyUrl) {
        errors.push("official_apply_url is required.");
      } else if (field === "official_apply_url" && allowMissingApplyUrl) {
        data[field] = null;
      }
      continue;
    }
    if (
      value === null &&
      (field === "source_url" || (field === "official_apply_url" && allowMissingApplyUrl))
    ) {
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

  // Taxonomy string fields: validate against allowed lists when provided
  const taxonomyStringFields = {
    job_function_primary: JOB_FUNCTIONS,
    seniority_level: SENIORITY_LEVELS,
    work_arrangement: WORK_ARRANGEMENTS,
    organisation_type: ORGANISATION_TYPES,
    employment_schedule: EMPLOYMENT_SCHEDULES,
    remote_eligibility: REMOTE_ELIGIBILITY,
    travel_requirement: TRAVEL_REQUIREMENTS,
    relocation: RELOCATION_OPTIONS,
    education_requirements: EDUCATION_LEVELS,
    currency: [],
  };
  for (const [field, allowedList] of Object.entries(taxonomyStringFields)) {
    const value = input[field];
    if (value === undefined) continue;
    if (value === null || value === "") {
      data[field] = null;
      continue;
    }
    if (typeof value !== "string" || value.trim().length === 0) {
      errors.push(`${field} must be a non-empty string.`);
      continue;
    }
    const trimmed = value.trim();
    if (allowedList.length > 0 && !allowedList.includes(trimmed)) {
      errors.push(`${field} must be one of: ${allowedList.join(", ")}.`);
      continue;
    }
    data[field] = trimmed;
  }

  // experience_min_years: non-negative integer
  if (input.experience_min_years !== undefined) {
    if (input.experience_min_years === null) {
      data.experience_min_years = null;
    } else if (typeof input.experience_min_years !== "number" || !Number.isInteger(input.experience_min_years) || input.experience_min_years < 0 || input.experience_min_years > 50) {
      errors.push("experience_min_years must be an integer between 0 and 50.");
    } else {
      data.experience_min_years = input.experience_min_years;
    }
  }

  // salary_min / salary_max: positive decimals
  for (const field of ["salary_min", "salary_max"]) {
    const value = input[field];
    if (value === undefined) continue;
    if (value === null) {
      data[field] = null;
      continue;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0 || num > 10_000_000) {
      errors.push(`${field} must be a positive number up to 10,000,000.`);
      continue;
    }
    data[field] = Math.round(num * 100) / 100;
  }

  // languages: array of { language: string, proficiency: string }
  if (input.languages !== undefined) {
    if (input.languages === null) {
      data.languages = [];
    } else if (!Array.isArray(input.languages) || input.languages.length > 20) {
      errors.push("languages must be an array of up to 20 items.");
    } else {
      const validated = [];
      let langError = false;
      for (const item of input.languages) {
        if (
          !item ||
          typeof item !== "object" ||
          Array.isArray(item) ||
          typeof item.language !== "string" ||
          item.language.trim().length === 0 ||
          !LANGUAGE_PROFICIENCIES.includes(item.proficiency)
        ) {
          langError = true;
          break;
        }
        validated.push({ language: item.language.trim(), proficiency: item.proficiency });
      }
      if (langError) {
        errors.push("Each language must have a non-empty language string and a valid proficiency (Basic, Intermediate, Professional, Fluent, Native).");
      } else {
        data.languages = validated;
      }
    }
  }

  // raw_source_payload: JSONB object
  if (input.raw_source_payload !== undefined) {
    if (input.raw_source_payload === null) {
      data.raw_source_payload = null;
    } else if (typeof input.raw_source_payload !== "object" || Array.isArray(input.raw_source_payload)) {
      errors.push("raw_source_payload must be a JSON object.");
    } else {
      data.raw_source_payload = input.raw_source_payload;
    }
  }

  // last_synced_at: ISO date string
  if (input.last_synced_at !== undefined) {
    if (input.last_synced_at === null) {
      data.last_synced_at = null;
    } else if (typeof input.last_synced_at !== "string" || Number.isNaN(Date.parse(input.last_synced_at))) {
      errors.push("last_synced_at must be a valid date string or null.");
    } else {
      data.last_synced_at = new Date(input.last_synced_at).toISOString();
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
