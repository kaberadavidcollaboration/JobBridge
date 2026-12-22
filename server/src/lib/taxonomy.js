/**
 * JobBridge Job Classification & Search Filtering Taxonomy
 *
 * Standard taxonomy for classifying vacancies from humanitarian, development,
 * international organisation and impact-sector job boards.
 *
 * Design principles:
 * - Job function = the work a person does (one primary, optional secondary)
 * - Sector = the programme area the work supports (one or more)
 * - Never guess missing information; use "Not specified"
 * - Keep original source values alongside normalised fields
 */

// 1. Job function categories (standard functions)
export const JOB_FUNCTIONS = [
  "Programme & Project Management",
  "Humanitarian Response & Emergency Management",
  "Monitoring, Evaluation, Accountability & Learning (MEAL)",
  "Research, Policy & Analysis",
  "Health & Medical",
  "Protection & Human Rights",
  "Education & Training",
  "Finance, Accounting & Audit",
  "Administration & Office Support",
  "Human Resources & Talent Management",
  "Logistics, Procurement & Supply Chain",
  "Information Technology & Digital",
  "Communications, Media & Advocacy",
  "Fundraising, Partnerships & Business Development",
  "Legal, Compliance & Risk",
  "Engineering, Infrastructure & WASH",
  "Environment, Climate & Agriculture",
  "Security & Safety",
  "Leadership & Executive Management",
  "Other / Not clearly stated",
];

// 2. Sector / thematic categories
export const SECTORS = [
  "Agriculture & Food Security",
  "Child Protection & Child Rights",
  "Climate Change & Environment",
  "Conflict, Peace & Security",
  "Economic Development & Livelihoods",
  "Education",
  "Emergency Response & Disaster Risk Reduction",
  "Energy",
  "Gender Equality & Women's Empowerment",
  "Governance, Democracy & Civil Society",
  "Health & Nutrition",
  "Human Rights & Protection",
  "Humanitarian Assistance",
  "Infrastructure & Shelter",
  "Migration, Refugees & Displacement",
  "Social Protection & Inclusion",
  "Technology & Digital Development",
  "Water, Sanitation & Hygiene (WASH)",
  "Urban Development",
  "Multi-sector / Cross-cutting",
];

// 3. Seniority / experience levels
export const SENIORITY_LEVELS = [
  "Internship / Student",
  "Volunteer",
  "Entry level",
  "Officer / Professional",
  "Senior professional",
  "Manager / Team lead",
  "Director / Head",
  "Executive / Country leadership",
  "Not specified",
];

// 4. Employment / contract types
export const CONTRACT_TYPES = [
  "Permanent / Open-ended",
  "Fixed-term contract",
  "Temporary / Short-term",
  "Consultancy",
  "Individual Contractor",
  "Internship / Traineeship",
  "Volunteer",
  "Fellowship",
  "Part-time",
  "Full-time",
  "Daily / Casual",
  "Not specified",
];

// 5. Work arrangement
export const WORK_ARRANGEMENTS = [
  "Remote",
  "Hybrid",
  "On-site",
  "Not specified",
];

// 6. Remote eligibility
export const REMOTE_ELIGIBILITY = [
  "Global",
  "Selected countries",
  "Region",
  "Not specified",
];

// 7. Travel requirement
export const TRAVEL_REQUIREMENTS = [
  "Frequent",
  "Occasional",
  "No travel stated",
  "Not specified",
];

// 8. Relocation
export const RELOCATION_OPTIONS = [
  "Offered",
  "Required",
  "Not offered",
  "Not stated",
];

// 9. Organisation types
export const ORGANISATION_TYPES = [
  "United Nations (UN) system",
  "International NGO (INGO)",
  "National / Local NGO",
  "Government / Public sector",
  "Intergovernmental organisation",
  "Development agency / Donor",
  "Private sector / Consultancy",
  "Academic / Research institution",
  "Foundation / Philanthropy",
  "Social enterprise / Impact organisation",
  "Other / Not specified",
];

// 10. Education levels
export const EDUCATION_LEVELS = [
  "Secondary school certificate",
  "Technical / vocational certificate",
  "Diploma / Associate qualification",
  "Bachelor's degree",
  "Postgraduate diploma",
  "Master's degree",
  "Doctorate (PhD or equivalent)",
  "Professional licence / certification",
  "Not specified",
];

// 11. Experience ranges
export const EXPERIENCE_RANGES = [
  { label: "No experience required", min: 0, max: 0 },
  { label: "Less than 1 year", min: 0, max: 1 },
  { label: "1–2 years", min: 1, max: 2 },
  { label: "3–5 years", min: 3, max: 5 },
  { label: "6–9 years", min: 6, max: 9 },
  { label: "10+ years", min: 10, max: null },
  { label: "Not specified", min: null, max: null },
];

// 12. Language proficiency levels
export const LANGUAGE_PROFICIENCIES = [
  "Basic",
  "Intermediate",
  "Professional",
  "Fluent",
  "Native",
];

// 13. Employment schedule
export const EMPLOYMENT_SCHEDULES = [
  "Full-time",
  "Part-time",
  "Not specified",
];

// 14. Application status
export const APPLICATION_STATUSES = [
  "Open",
  "Closing soon",
  "Closed",
  "Source status unknown",
];

// Helper: validate a value is in a given taxonomy list
export function isValidTaxonomyValue(value, allowed) {
  if (value === undefined || value === null) return false;
  return allowed.includes(value);
}

// Helper: get valid values or empty array
export function getValidValues(values) {
  return [...values];
}

export default {
  JOB_FUNCTIONS,
  SECTORS,
  SENIORITY_LEVELS,
  CONTRACT_TYPES,
  WORK_ARRANGEMENTS,
  REMOTE_ELIGIBILITY,
  TRAVEL_REQUIREMENTS,
  RELOCATION_OPTIONS,
  ORGANISATION_TYPES,
  EDUCATION_LEVELS,
  EXPERIENCE_RANGES,
  LANGUAGE_PROFICIENCIES,
  EMPLOYMENT_SCHEDULES,
  APPLICATION_STATUSES,
  isValidTaxonomyValue,
  getValidValues,
};