export function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "Not specified";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not specified" : new Intl.DateTimeFormat("en", options).format(date);
}

export function formatRelativeDate(value) {
  const timestamp = new Date(value || "").getTime();
  if (!Number.isFinite(timestamp)) return "Date not listed";
  const elapsed = Date.now() - timestamp;
  if (elapsed < 0) return "Scheduled";
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value, { day: "numeric", month: "short" });
}

export function isNewPosted(job) {
  const timestamp = new Date(job.posted_at || "").getTime();
  const age = Date.now() - timestamp;
  return Number.isFinite(timestamp) && age >= 0 && age < 24 * 60 * 60 * 1000;
}

export function getOrganizationName(job, fallback = "Organization not listed") {
  const organization = typeof job.organization === "string" ? job.organization.trim() : "";
  if (!organization || /(?:^|\s)listing$/i.test(organization)) return fallback;
  return organization;
}

export function getCardDescription(job = {}) {
  const source = typeof job?.source_name === "string" ? job.source_name.trim().toLowerCase() : "";
  const userProvidedContent = source === "employer submission" || source === "csv import";
  const description = typeof job?.description === "string" ? job.description.trim() : "";
  const summary = typeof job?.summary === "string" ? job.summary.trim() : "";
  return (userProvidedContent && description)
    || summary
    || (description ? "View the original listing for full details." : "A detailed description is not available for this role.");
}

export function isExpired(job) {
  const deadline = new Date(job.deadline_at || "").getTime();
  return Number.isFinite(deadline) && deadline < Date.now();
}

export function deadlineLabel(job) {
  if (!job.deadline_at) return "Deadline not listed";
  if (isExpired(job)) return "Deadline passed";
  const daysLeft = Math.ceil((new Date(job.deadline_at).getTime() - Date.now()) / 86400000);
  if (daysLeft <= 7) return `Closes in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  return `Closes ${formatDate(job.deadline_at, { day: "numeric", month: "short" })}`;
}

export function formatSalary(job) {
  if (!job.currency || (job.salary_min == null && job.salary_max == null)) return "";
  try {
    const formatter = new Intl.NumberFormat("en", {
      style: "currency",
      currency: job.currency,
      maximumFractionDigits: 0,
    });
    if (job.salary_min != null && job.salary_max != null) {
      return `${formatter.format(job.salary_min)}–${formatter.format(job.salary_max)}`;
    }
    if (job.salary_min != null) return `From ${formatter.format(job.salary_min)}`;
    return `Up to ${formatter.format(job.salary_max)}`;
  } catch {
    return "";
  }
}

export function getSavedJobs() {
  try {
    const saved = JSON.parse(localStorage.getItem("jobbridge-saved-jobs") || "[]");
    return Array.isArray(saved) ? saved.filter((slug) => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

export function saveJob(job) {
  const saved = getSavedJobs();
  const next = saved.includes(job.slug)
    ? saved.filter((slug) => slug !== job.slug)
    : [...saved, job.slug];
  localStorage.setItem("jobbridge-saved-jobs", JSON.stringify(next));
  window.dispatchEvent(new Event("jobbridge-saved-change"));
  window.dispatchEvent(new CustomEvent("jobbridge-toast", {
    detail: next.includes(job.slug) ? "Opportunity saved" : "Removed from saved jobs",
  }));
  return next;
}
