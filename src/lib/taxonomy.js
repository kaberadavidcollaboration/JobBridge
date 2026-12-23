/**
 * JobBridge Frontend Taxonomy Constants
 * Mirrors the backend taxonomy for consistent filter labels.
 */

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

export const WORK_ARRANGEMENTS = ["Remote", "Hybrid", "On-site", "Not specified"];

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

export const DATE_POSTED_OPTIONS = [
  { label: "Last 24 hours", value: "24h" },
  { label: "Last 3 days", value: "3d" },
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Any time", value: "any" },
];

export const CLOSING_DATE_OPTIONS = [
  { label: "Within 7 days", value: "7d" },
  { label: "Within 14 days", value: "14d" },
  { label: "Within 30 days", value: "30d" },
  { label: "Any time", value: "any" },
];

export const EXPERIENCE_RANGE_OPTIONS = [
  { label: "No experience required", value: "0" },
  { label: "1–2 years", value: "1" },
  { label: "3–5 years", value: "3" },
  { label: "6–9 years", value: "6" },
  { label: "10+ years", value: "10" },
  { label: "Not specified", value: "any" },
];

export const COUNTRY_OPTIONS = [
  { label: "Rwanda", code: "RW" },
  { label: "Kenya", code: "KE" },
  { label: "Uganda", code: "UG" },
  { label: "Tanzania", code: "TZ" },
  { label: "Ethiopia", code: "ET" },
  { label: "Nigeria", code: "NG" },
  { label: "South Africa", code: "ZA" },
  { label: "Global / Any", code: null },
];