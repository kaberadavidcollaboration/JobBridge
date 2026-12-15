import { supabase } from "./supabase.js";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

async function request(path, { method = "GET", body } = {}) {
  let accessToken;
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    accessToken = data.session?.access_token;
  }

  const response = await fetch(`${apiBaseUrl}/api${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const responseText = await response.text();
  let payload;

  try {
    payload = responseText ? JSON.parse(responseText) : null;
  } catch {
    throw new Error(`API returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const details = Array.isArray(payload?.details) ? payload.details.join(" ") : payload?.detail;
    const message = [payload?.error || payload?.message, details]
      .filter((part) => typeof part === "string" && part.trim())
      .join(" ");
    throw new Error(message || `API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function getJobs() {
  const payload = await request("/jobs?limit=100");
  if (!Array.isArray(payload?.jobs)) {
    throw new Error("API response did not contain a jobs list.");
  }
  return payload.jobs;
}

export async function getManagedJobs() {
  const payload = await request("/jobs/manage");
  if (!Array.isArray(payload?.jobs)) {
    throw new Error("API response did not contain managed jobs.");
  }
  return payload.jobs;
}

export async function fetchReliefWebJobsNow() {
  return request("/jobs/ingest/reliefweb", { method: "POST" });
}

export async function fetchAkaziJobsNow() {
  return request("/jobs/ingest/akazi", { method: "POST" });
}

export async function fetchImyanyaJobsNow() {
  return request("/jobs/ingest/imyanya", { method: "POST" });
}

export async function fetchReliefWebRssJobsNow() {
  return request("/jobs/ingest/reliefweb-rss", { method: "POST" });
}

export async function publishAllDraftJobsNow() {
  return request("/jobs/publish-all", { method: "POST" });
}

export async function getJob(slug) {
  const payload = await request(`/jobs/${encodeURIComponent(slug)}`);
  if (!payload?.job) {
    throw new Error("API response did not contain the requested job.");
  }
  return payload.job;
}

export async function createJob(job) {
  return request("/jobs", { method: "POST", body: job });
}

export async function updateJob(slug, changes) {
  return request(`/jobs/${encodeURIComponent(slug)}`, { method: "PATCH", body: changes });
}

export async function deleteJob(slug) {
  return request(`/jobs/${encodeURIComponent(slug)}`, { method: "DELETE" });
}
