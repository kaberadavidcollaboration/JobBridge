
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
    adapter: unavailableAdapter("ReliefWeb"),
    url: "https://reliefweb.int/jobs/rss.xml",
    enabled: false,
    reason: "Automatic syncing is paused; use the approved CSV import flow for now.",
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
