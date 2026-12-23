import { fetchRssJobs } from "./rss.js";

export async function reliefWebAdapter(request) {
  const jobs = await fetchRssJobs(request);
  return jobs.filter((job) => /^rwanda$/i.test(job.location.trim()));
}
