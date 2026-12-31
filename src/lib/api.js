import { supabase } from "./supabase.js";

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const apiBaseUrl = import.meta.env.PROD ? "" : configuredApiBaseUrl;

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

function sendUploadRequest(path, body, accessToken, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${apiBaseUrl}/api${path}`);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Content-Type", "application/json");
    if (accessToken) xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.upload.addEventListener("progress", (event) => {
      onProgress?.({
        progress: event.lengthComputable ? Math.floor((event.loaded / event.total) * 100) : null,
        loaded: event.loaded,
        total: event.lengthComputable ? event.total : null,
      });
    });
    xhr.addEventListener("load", () => resolve({
      status: xhr.status,
      ok: xhr.status >= 200 && xhr.status < 300,
      text: xhr.responseText,
    }));
    xhr.addEventListener("error", () => reject(new Error("Network error while uploading the CSV.")));
    xhr.addEventListener("abort", () => reject(new Error("CSV upload was cancelled.")));
    xhr.send(JSON.stringify(body));
  });
}

function parseResponseText(responseText, status, retriedWithRefreshedToken = false) {
  let payload;
  try {
    payload = responseText ? JSON.parse(responseText) : null;
  } catch {
    throw new Error(`API returned an invalid response (HTTP ${status}).`);
  }

  if (status < 200 || status >= 300) {
    const details = Array.isArray(payload?.details) ? payload.details.join(" ") : payload?.detail;
    const message = [payload?.error || payload?.message, details]
      .filter((part) => typeof part === "string" && part.trim())
      .join(" ");
    if (status === 401 && retriedWithRefreshedToken) {
      throw new Error(
        `The API rejected your refreshed session. Sign out and sign in again. ${message}`,
      );
    }
    throw new Error(message || `API request failed (HTTP ${status}).`);
  }
  return payload;
}

async function readResponseText(response, onProgress) {
  const contentLength = Number(response.headers.get("content-length"));
  if (
    !Number.isFinite(contentLength)
    || contentLength <= 0
    || typeof response.body?.getReader !== "function"
  ) {
    const text = await response.text();
    onProgress?.({ progress: 100, loaded: contentLength || null, total: contentLength || null });
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let loaded = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.byteLength;
      text += decoder.decode(value, { stream: true });
      onProgress?.({
        progress: Math.min(99, Math.floor((loaded / contentLength) * 100)),
        loaded,
        total: contentLength,
      });
    }
    text += decoder.decode();
    onProgress?.({ progress: 100, loaded, total: contentLength });
    return text;
  } finally {
    reader.releaseLock();
  }
}

async function request(path, { method = "GET", body, onProgress } = {}) {
  let accessToken;
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    accessToken = data.session?.access_token;
  }

  if (method === "GET") onProgress?.({ progress: 0, loaded: 0, total: null });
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

  const responseText = await readResponseText(response, method === "GET" ? onProgress : undefined);
  return parseResponseText(responseText, response.status, retriedWithRefreshedToken);
}

export async function getJobs(onProgress) {
  const jobs = [];
  const limit = 100;
  let total = null;
  onProgress?.({ progress: 0, loaded: 0, total });
  for (let offset = 0; offset < 10_000; offset += limit) {
    const payload = await request(`/jobs?limit=${limit}&offset=${offset}`);
    if (!Array.isArray(payload?.jobs)) {
      throw new Error("API response did not contain a jobs list.");
    }
    if (Number.isInteger(payload.pagination?.total) && payload.pagination.total >= 0) {
      total = payload.pagination.total;
    }
    jobs.push(...payload.jobs);
    if (total !== null) {
      onProgress?.({
        progress: total === 0 ? 100 : Math.min(99, Math.floor((jobs.length / total) * 100)),
        loaded: jobs.length,
        total,
      });
    } else {
      onProgress?.({ progress: null, loaded: jobs.length, total: null });
    }
    if (total !== null ? jobs.length >= total : payload.jobs.length < limit) break;
  }
  if (total !== null && jobs.length < total) {
    throw new Error("Could not load all opportunities; the result set exceeds the supported page limit.");
  }
  onProgress?.({ progress: 100, loaded: jobs.length, total: total ?? jobs.length });
  return jobs;
}

export async function getManagedJobs(onProgress) {
  const jobs = [];
  const limit = 100;
  let total = null;
  onProgress?.({ progress: 0, loaded: 0, total });

  for (let offset = 0; ; offset += limit) {
    const payload = await request(`/jobs/manage?limit=${limit}&offset=${offset}`);
    if (!Array.isArray(payload?.jobs)) {
      throw new Error("API response did not contain managed jobs.");
    }

    if (Number.isInteger(payload.pagination?.total) && payload.pagination.total >= 0) {
      if (total !== null && payload.pagination.total !== total) {
        throw new Error("The managed listing count changed while loading. Retry to get a complete list.");
      }
      total = payload.pagination.total;
    } else if (payload.jobs.length === limit) {
      throw new Error("The API does not provide complete managed-job pagination.");
    }

    jobs.push(...payload.jobs);
    onProgress?.({
      progress: total === null
        ? null
        : total === 0
          ? 100
          : Math.min(99, Math.floor((jobs.length / total) * 100)),
      loaded: jobs.length,
      total,
    });

    if (total !== null && payload.jobs.length === 0 && jobs.length < total) {
      throw new Error("The managed listings could not be fully loaded. Retry to get a complete list.");
    }
    if (total !== null ? jobs.length >= total : payload.jobs.length < limit) break;
  }

  onProgress?.({ progress: 100, loaded: jobs.length, total: total ?? jobs.length });
  return jobs;
}

export async function approveManagedJob(slug, eligibilityStatus, evidence) {
  return request(`/jobs/${encodeURIComponent(slug)}/approve`, {
    method: "POST",
    body: { eligibility_status: eligibilityStatus, evidence },
  });
}

export async function publishManagedJob(slug) {
  return request(`/jobs/${encodeURIComponent(slug)}/publish`, { method: "POST" });
}

export async function importJobsFromCsv(csv, sourceName = "", onProgress) {
  let accessToken;
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    accessToken = data.session?.access_token;
  }

  const body = { csv, ...(sourceName ? { sourceName } : {}) };
  let response = await sendUploadRequest("/jobs/import-csv", body, accessToken, onProgress);
  let retriedWithRefreshedToken = false;
  if (response.status === 401 && accessToken && supabase) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) {
      throw new Error(`Your sign-in session could not be refreshed: ${error.message}`);
    }
    accessToken = data.session?.access_token;
    if (!accessToken) throw new Error("Your sign-in session has expired. Sign in again.");
    response = await sendUploadRequest("/jobs/import-csv", body, accessToken, onProgress);
    retriedWithRefreshedToken = true;
  }
  return parseResponseText(response.text, response.status, retriedWithRefreshedToken);
}

export async function importJobsFromXml(xml, onProgress) {
  let accessToken;
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    accessToken = data.session?.access_token;
  }

  let response = await sendUploadRequest(
    "/jobs/import-rss-xml",
    { xml },
    accessToken,
    onProgress,
  );
  let retriedWithRefreshedToken = false;
  if (response.status === 401 && accessToken && supabase) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) {
      throw new Error(`Your sign-in session could not be refreshed: ${error.message}`);
    }
    accessToken = data.session?.access_token;
    if (!accessToken) throw new Error("Your sign-in session has expired. Sign in again.");
    response = await sendUploadRequest(
      "/jobs/import-rss-xml",
      { xml },
      accessToken,
      onProgress,
    );
    retriedWithRefreshedToken = true;
  }
  return parseResponseText(response.text, response.status, retriedWithRefreshedToken);
}

export async function generateRwandaCsvFromFeeds(feeds) {
  return request("/jobs/generate-csv-from-feeds", { method: "POST", body: { feeds } });
}

export async function enhanceJobsCsv(csv) {
  return request("/jobs/enhance-csv", { method: "POST", body: { csv } });
}

export async function publishAllDraftJobsNow() {
  return request("/jobs/publish-all", { method: "POST" });
}

export async function getJob(slug, onProgress) {
  const payload = await request(`/jobs/${encodeURIComponent(slug)}`, { onProgress });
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
