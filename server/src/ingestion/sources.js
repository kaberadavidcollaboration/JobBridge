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
    reason: "Automatic ReliefWeb RSS syncing is enabled.",
  },
  {
    name: "Devex",
    adapter: unavailableAdapter("Devex"),
    url: "",
    enabled: false,
    reason: "Automatic syncing is paused; use the approved CSV import flow for now.",
  },
  {
    name: "Impactpool",
    adapter: unavailableAdapter("Impactpool"),
    url: "",
    enabled: false,
    reason: "Automatic syncing is paused; use the approved CSV import flow for now.",
  },
  {
    name: "Unstop",
    adapter: unavailableAdapter("Unstop"),
    url: "",
    enabled: false,
    reason: "Automatic syncing is paused; use the approved CSV import flow for now.",
  },
];
