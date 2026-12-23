import { reliefWebAdapter } from "./adapters/reliefweb.js";
import { rssAdapter } from "./adapters/rss.js";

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

export const weWorkRemotelySources = weWorkRemotelyFeeds.map(([name, url]) => ({
  name,
  adapter: rssAdapter,
  url,
  enabled: true,
}));

export const sources = [
  {
    name: "ReliefWeb",
    adapter: reliefWebAdapter,
    url: "https://reliefweb.int/jobs/rss.xml?advanced-search=%28C198%29",
    enabled: true,
  },
  ...weWorkRemotelySources,
  {
    name: "Jobicy",
    adapter: rssAdapter,
    url: "https://jobicy.com/jobs/feed",
    enabled: true,
  },
  {
    name: "Himalayas",
    adapter: rssAdapter,
    url: "https://himalayas.app/jobs/rss",
    enabled: true,
  },
];
