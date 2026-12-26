import { assessRwandaEligibility } from "../rwanda-eligibility.js";
import { rssAdapter } from "./rss.js";

export async function reliefWebRssAdapter(request) {
  const jobs = await rssAdapter(request);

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
