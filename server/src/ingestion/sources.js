
import { reliefWebRssAdapter } from "./adapters/reliefweb-rss.js";
import { rssAdapter } from "./adapters/rss.js";

function unavailableAdapter(sourceName) {
  return async () => {
    throw new Error(
      `${sourceName} integration requires verified, authorized source access.`,
    );
  };
}

// Preserve the existing WWR group for the legacy dashboard route.
const weWorkRemotelyFeeds = [
  ["We Work Remotely - Customer Support", "https://weworkremotely.com/categories/remote-customer-support-jobs.rss"],
  ["We Work Remotely - Product", "https://weworkremotely.com/categories/remote-product-jobs.rss"],
  ["We Work Remotely - Full-Stack Programming", "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss"],
  ["We Work Remotely - Back-End Programming", "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss"],
  ["We Work Remotely - Front-End Programming", "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss"],
  ["We Work Remotely - Programming", "https://weworkremotely.com/categories/remote-programming-jobs.rss"],
  ["We Work Remotely - Sales and Marketing", "https://weworkremotely.com/categories/remote-sales-and-marketing-jobs.rss"],
  ["We Work Remotely - Management and Finance", "https://weworkremotely.com/categories/remote-management-and-finance-jobs.rss"],
  ["We Work Remotely - Design", "https://weworkremotely.com/categories/remote-design-jobs.rss"],
  ["We Work Remotely - DevOps and System Admin", "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss"],
  ["We Work Remotely - All Other", "https://weworkremotely.com/categories/all-other-remote-jobs.rss"],
];

export const weWorkRemotelySources = weWorkRemotelyFeeds.map(
  ([name, url]) => ({
    name,
    adapter: rssAdapter,
    url,
    enabled: true,
  }),
);

// JobBridge's new four-source Rwanda opportunities registry.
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
