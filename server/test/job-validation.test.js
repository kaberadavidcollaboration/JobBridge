import assert from "node:assert/strict";
import test from "node:test";
import { slugifyJob, validateJobPayload } from "../src/lib/job-validation.js";

const validJob = {
  title: "Programme Internship",
  organization: "JobBridge",
  location: "Kigali",
  location_type: "Kigali",
  contract_type: "Internship",
  category: "Programme & Policy",
  summary: "Support a programme team.",
  official_apply_url: "https://example.org/apply",
  responsibilities: ["Support planning."],
};

test("validates and normalizes a job payload", () => {
  const result = validateJobPayload(validJob);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.data.responsibilities, ["Support planning."]);
  assert.equal(result.data.official_apply_url, validJob.official_apply_url);
});

test("allows source CSV drafts without an application URL while keeping it required elsewhere", () => {
  const missingApplyUrl = { ...validJob, official_apply_url: null };
  assert.ok(validateJobPayload(missingApplyUrl).errors.some((error) =>
    error.includes("official_apply_url"),
  ));

  const csvDraft = validateJobPayload(missingApplyUrl, { allowMissingApplyUrl: true });
  assert.deepEqual(csvDraft.errors, []);
  assert.equal(csvDraft.data.official_apply_url, null);
});

test("rejects unsafe application URLs and invalid list fields", () => {
  const result = validateJobPayload({
    ...validJob,
    official_apply_url: "http://example.org/apply",
    qualifications: ["", 4],
  });
  assert.equal(result.data, null);
  assert.ok(result.errors.some((error) => error.includes("HTTPS URL")));
  assert.ok(result.errors.some((error) => error.includes("qualifications")));
});

test("requires an admin-safe slug format and derives normalized slugs", () => {
  const result = validateJobPayload({ ...validJob, slug: "Invalid Slug" });
  assert.equal(result.data, null);
  assert.ok(result.errors.some((error) => error.includes("slug")));
  assert.equal(slugifyJob("M&E Officer — Kigali"), "m-e-officer-kigali");
});

test("rejects empty partial updates", () => {
  const result = validateJobPayload({}, { partial: true, allowSlug: false });
  assert.equal(result.data, null);
  assert.ok(result.errors.some((error) => error.includes("At least one field")));
});

test("validates optional job descriptions and HTTPS image URLs", () => {
  const result = validateJobPayload({
    ...validJob,
    description: " Full job details ",
    image_url: "https://example.org/image.jpg",
  });
  assert.deepEqual(result.errors, []);
  assert.equal(result.data.description, "Full job details");
  assert.equal(result.data.image_url, "https://example.org/image.jpg");

  const invalid = validateJobPayload({
    ...validJob,
    description: "x".repeat(20_001),
    image_url: "http://example.org/image.jpg",
  });
  assert.equal(invalid.data, null);
  assert.ok(invalid.errors.some((error) => error.includes("description")));
  assert.ok(invalid.errors.some((error) => error.includes("image_url")));
});
