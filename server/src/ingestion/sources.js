
import { reliefWebRssAdapter } from "./adapters/reliefweb-rss.js";

function unavailableAdapter(sourceName) {
  return async () => {
    throw new Error(
      `${sourceName} integration requires verified, authorized source access.`,
    );
  };
}

export const sources = [
  {
    name: "ReliefWeb",
    adapter: reliefWebRssAdapter,
    url: "https://reliefweb.int/jobs/rss.xml",
    enabled: true,
  },
  {
    name: "Devex",
    adapter: unavailableAdapter("Devex"),
    url: "",
    enabled: false,
    reason: "No authorized API or feed endpoint is configured; page scraping is not enabled.",
  },
  {
    name: "Impactpool",
    adapter: unavailableAdapter("Impactpool"),
    url: "",
    enabled: false,
    reason: "No authorized API or feed endpoint is configured; page scraping is not enabled.",
  },
  {
    name: "Unstop",
    adapter: unavailableAdapter("Unstop"),
    url: "",
    enabled: false,
    reason: "No authorized API or feed endpoint is configured; page scraping is not enabled.",
  },
];
