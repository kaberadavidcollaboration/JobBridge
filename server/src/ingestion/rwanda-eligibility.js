const RWANDA_CODE = "RWA";

const RWANDA_LOCATION_PATTERN =
  /\b(rwanda|kigali|huye|musanze|rubavu|nyagatare|rusizi|nyanza|ruhango|karongi|gicumbi|rwamagana|kayonza|burera|gakenke|ngororero|nyamagabe|nyaruguru|gisagara|kamonyi|bugesera|kirehe|ngoma|gasabo|kicukiro|nyarugenge)\b/i;

const RWANDA_ELIGIBILITY_PATTERN =
  /\b(rwandan nationals|rwanda nationals|citizens of rwanda|nationals of rwanda|applicants from rwanda|candidates from rwanda|residents of rwanda|rwanda-based applicants|based in rwanda|all nationalities|worldwide applicants|open worldwide)\b/i;

export function assessRwandaEligibility(job) {
  if (!job || typeof job !== "object") {
    return {
      status: "unconfirmed",
      reason: "Job information is unavailable.",
    };
  }

  const countryCode = String(job.countryCode || "").trim().toUpperCase();

  if (countryCode === RWANDA_CODE) {
    return {
      status: "rwanda_based",
      reason: "The source identifies Rwanda as the duty-station country.",
    };
  }

  const location = String(job.location || "");

  if (RWANDA_LOCATION_PATTERN.test(location)) {
    return {
      status: "rwanda_based",
      reason: "The job location identifies a location in Rwanda.",
    };
  }

  const eligibleCountries = Array.isArray(job.eligibleCountries)
    ? job.eligibleCountries
    : [];

  if (
    eligibleCountries.some((country) =>
      /\brwanda\b/i.test(String(country))
    )
  ) {
    return {
      status: "rwanda_eligible",
      reason: "Rwanda is explicitly included among eligible countries.",
    };
  }

  const eligibilityText = [
    job.eligibility,
    job.remoteEligibility,
    job.howToApply,
    job.description,
  ].filter(Boolean).join(" ");

  if (RWANDA_ELIGIBILITY_PATTERN.test(eligibilityText)) {
    return {
      status: "rwanda_eligible",
      reason: "The opportunity explicitly permits applicants from Rwanda or worldwide.",
    };
  }

  return {
    status: "unconfirmed",
    reason: "There is insufficient evidence of Rwanda eligibility.",
  };
}