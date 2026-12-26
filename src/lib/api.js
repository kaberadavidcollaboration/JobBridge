import { supabase } from "./supabase.js";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

async function sendRequest(path, method, body, accessToken) {
  return fetch(`${apiBaseUrl}/api${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function request(path, { method = "GET", body } = {}) {
  let accessToken;
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    accessToken = data.session?.access_token;
  }

  let response = await sendRequest(path, method, body, accessToken);
  let retriedWithRefreshedToken = false;

  if (response.status === 401 && accessToken && supabase) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) {
      throw new Error(`Your sign-in session could not be refreshed: ${error.message}`);
    }

    accessToken = data.session?.access_token;
    if (!accessToken) {
      throw new Error("Your sign-in session has expired. Sign in again.");
    }

    response = await sendRequest(path, method, body, accessToken);
    retriedWithRefreshedToken = true;
  }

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
    if (response.status === 401 && retriedWithRefreshedToken) {
      throw new Error(
        `The API rejected your refreshed session. Sign out and sign in again. ${message}`,
      );
    }
    throw new Error(message || `API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function getJobs() {
  const jobs = [];
  const limit = 100;
  for (let offset = 0; offset < 10_000; offset += limit) {
    const payload = await request(`/jobs?limit=${limit}&offset=${offset}`);
    if (!Array.isArray(payload?.jobs)) {
      throw new Error("API response did not contain a jobs list.");
    }
    jobs.push(...payload.jobs);
    if (payload.jobs.length < limit) break;
  }
  return jobs;
}

export async function getManagedJobs() {
  const payload = await request("/jobs/manage");
  if (!Array.isArray(payload?.jobs)) {
    throw new Error("API response did not contain managed jobs.");
  }
  return payload.jobs;
}

export async function fetchWeWorkRemotelyJobsNow() {
  return request("/jobs/ingest", { method: "POST" });
}

export async function fetchRwandaSourcesNow() {
  return request("/jobs/ingest/rwanda-sources", { method: "POST" });
}

export async function importJobsFromCsv(csv) {
  return request("/jobs/import-csv", { method: "POST", body: { csv } });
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
