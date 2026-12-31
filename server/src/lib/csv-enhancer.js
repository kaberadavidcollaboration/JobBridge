import { parseJobsCsv } from "./csv-job-import.js";

const categoryRules = [
  ["Health", /\bhealth|medical|clinical|nursing|nutrition|pharmacy\b/i],
  ["Education", /\beducation|teacher|school|training|learning\b/i],
  ["Finance", /\bfinance|accounting|budget|audit|treasury\b/i],
  ["Information Technology", /\bsoftware|developer|information technology|it officer|data|cyber\b/i],
  ["Monitoring & Evaluation", /\bmonitoring|evaluation|m&e|results|data analysis\b/i],
  ["Operations", /\boperations|logistics|supply chain|procurement|administration\b/i],
  ["Program Management", /\bprogramme|program|project|coordinator|manager\b/i],
  ["Communications", /\bcommunications|communication|media|public relations|advocacy\b/i],
  ["Human Resources", /\bhuman resources|hr officer|recruitment|talent\b/i],
];

const skillRules = [
  ["Project management", /\bproject management|programme management|project planning\b/i],
  ["Monitoring and evaluation", /\bmonitoring|evaluation|m&e\b/i],
  ["Data analysis", /\bdata analysis|analytics|excel|sql\b/i],
  ["Communication", /\bcommunication|writing|reporting|presentation\b/i],
  ["Finance", /\bfinance|budget|accounting|audit\b/i],
  ["Leadership", /\bleadership|team management|supervision\b/i],
];

function inferCategory(title, description, current) {
  if (current && current !== "General") return current;
  const text = `${title} ${description}`;
  return categoryRules.find(([, pattern]) => pattern.test(text))?.[0] || "General";
}

function inferSummary(description, current) {
  if (current?.trim()) return current.trim();
  const clean = description.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return clean ? `${clean.slice(0, 280)}${clean.length > 280 ? "…" : ""}` : "";
}

function inferLocation(location, description) {
  if (location && location !== "Not specified" && location !== "Rwanda") return location;
  const text = `${location} ${description}`;
  const match = text.match(/\b(?:location|duty station|place of work|country)\s*[:=-]\s*([^.;\n]+)/i);
  return match?.[1]?.trim() || (/rwanda|kigali|huye|musanze|rubavu|nyagatare/i.test(text) ? "Rwanda" : location || "Not specified");
}

function inferContract(title, description, current) {
  if (current && current !== "Not specified") return current;
  const text = `${title} ${description}`;
  if (/intern|trainee|student/i.test(text)) return "Internship / Traineeship";
  if (/volunteer/i.test(text)) return "Volunteer";
  if (/consultant|consultancy/i.test(text)) return "Consultancy";
  if (/part.?time/i.test(text)) return "Part-time";
  if (/full.?time/i.test(text)) return "Full-time";
  return "Not specified";
}

function inferSkills(title, description) {
  const text = `${title} ${description}`;
  return skillRules.filter(([, pattern]) => pattern.test(text)).map(([skill]) => skill);
}

function inferSeniority(title, description, current) {
  if (current && current !== "Not specified") return current;
  const text = `${title} ${description}`;
  if (/director|executive|head of/i.test(text)) return "Executive / Country leadership";
  if (/manager|lead|coordinator/i.test(text)) return "Manager / Team lead";
  if (/senior/i.test(text)) return "Senior professional";
  if (/intern|trainee|student/i.test(text)) return "Internship / Student";
  if (/junior|entry level|graduate/i.test(text)) return "Entry level";
  return "Not specified";
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function enhanceJobsCsv(inputCsv) {
  const records = parseJobsCsv(inputCsv);
  const rows = [];
  const results = [];
  let enhanced = 0;
  let unchanged = 0;
  let failed = 0;

  for (const record of records) {
    if (record.error || record.skipped || !record.job) {
      failed += 1;
      results.push({
        row: record.row,
        title: record.title || `CSV row ${record.row}`,
        enhanced: false,
        error: record.error || record.skipReason || "The row could not be parsed.",
      });
      continue;
    }

    const job = record.job;
    const description = String(job.description || "").trim();
    const title = String(job.title || "").trim();
    const changes = {};
    const category = inferCategory(title, description, job.category);
    const summary = inferSummary(description, job.summary);
    const location = inferLocation(job.location, description);
    const contractType = inferContract(title, description, job.contract_type);
    const seniority = inferSeniority(title, description, job.seniority_level);
    const skills = inferSkills(title, description);

    if (category !== job.category) changes.category = category;
    if (summary !== job.summary) changes.summary = summary;
    if (location !== job.location) changes.location = location;
    if (contractType !== job.contract_type) changes.contract_type = contractType;
    if (seniority !== job.seniority_level) changes.seniority_level = seniority;
    if (skills.length && !job.skills?.length) changes.skills = skills;

    const changed = Object.keys(changes).length > 0;
    if (changed) enhanced += 1;
    else unchanged += 1;

    const output = {
      title,
      organization: job.organization || "",
      location,
      country_code: job.country_code || "",
      contract_type: contractType,
      seniority_level: seniority,
      category,
      summary,
      description,
      official_apply_url: job.official_apply_url || "",
      source_url: job.source_url || "",
      source_name: job.source_name || "",
      skills: skills.join(", "),
      changes: Object.keys(changes).join("; "),
    };
    rows.push(output);
    results.push({
      row: record.row,
      title,
      enhanced: changed,
      changes: Object.keys(changes),
    });
  }

  const columns = [
    "title", "organization", "location", "country_code", "contract_type",
    "seniority_level", "category", "summary", "description",
    "official_apply_url", "source_url", "source_name", "skills", "changes",
  ];
  const csv = `${columns.join(",")}\r\n${rows.map((row) =>
    columns.map((column) => csvCell(row[column])).join(","),
  ).join("\r\n")}\r\n`;

  return { csv, enhanced, unchanged, failed, results };
}
