import { assessRwandaEligibility } from "../rwanda-eligibility.js";
import { rssAdapter } from "./rss.js";

export function filterReliefWebJobs(jobs) {
  return jobs.flatMap((job) => {
    const eligibility = assessRwandaEligibility(job);
    if (eligibility.status === "unconfirmed") return [];

    return [{
      ...job,
      ...(eligibility.status === "rwanda_based"
        ? { countryCode: "RWA" }
        : {}),
    }];
  });
}

export async function reliefWebRssAdapter(request) {
  return filterReliefWebJobs(await rssAdapter(request));
}
