import {
  JOB_FUNCTIONS, SECTORS, SENIORITY_LEVELS, CONTRACT_TYPES, WORK_ARRANGEMENTS,
  ORGANISATION_TYPES, DATE_POSTED_OPTIONS, CLOSING_DATE_OPTIONS,
  EXPERIENCE_RANGE_OPTIONS, COUNTRY_OPTIONS,
} from "../lib/taxonomy.js";
import MenuIcon from "./MenuIcon.jsx";

export default function FilterPanel({
  onClose,
  onClearFilters,
  locationFilter, setLocationFilter,
  countryFilter, setCountryFilter,
  organizationFilter, setOrganizationFilter,
  jobFunctionFilter, setJobFunctionFilter,
  sectorFilter, setSectorFilter,
  seniorityFilter, setSeniorityFilter,
  contractFilter, setContractFilter,
  workArrangementFilter, setWorkArrangementFilter,
  organisationTypeFilter, setOrganisationTypeFilter,
  datePostedFilter, setDatePostedFilter,
  closingDateFilter, setClosingDateFilter,
  experienceFilter, setExperienceFilter,
  skillsFilter, setSkillsFilter,
  organizations,
}) {
  const activeFilters = [];
  if (locationFilter && locationFilter !== "All locations") activeFilters.push(locationFilter);
  if (countryFilter) activeFilters.push(`Country: ${countryFilter}`);
  if (organizationFilter) activeFilters.push(organizationFilter);
  if (jobFunctionFilter) activeFilters.push(jobFunctionFilter);
  if (sectorFilter) activeFilters.push(sectorFilter);
  if (seniorityFilter) activeFilters.push(seniorityFilter);
  if (contractFilter) activeFilters.push(contractFilter);
  if (workArrangementFilter) activeFilters.push(workArrangementFilter);
  if (organisationTypeFilter) activeFilters.push(organisationTypeFilter);
  if (datePostedFilter !== "any") activeFilters.push(`Posted: ${DATE_POSTED_OPTIONS.find((option) => option.value === datePostedFilter)?.label}`);
  if (closingDateFilter !== "any") activeFilters.push(`Closing: ${CLOSING_DATE_OPTIONS.find((option) => option.value === closingDateFilter)?.label}`);
  if (experienceFilter !== "any") activeFilters.push(`Experience: ${EXPERIENCE_RANGE_OPTIONS.find((option) => option.value === experienceFilter)?.label}`);
  if (skillsFilter.trim()) activeFilters.push(`Skills: ${skillsFilter}`);

  const resetFilters = () => {
    if (onClearFilters) {
      onClearFilters();
      return;
    }
    setLocationFilter("All locations");
    setCountryFilter(null);
    setOrganizationFilter("");
    setJobFunctionFilter("");
    setSectorFilter("");
    setSeniorityFilter("");
    setContractFilter("");
    setWorkArrangementFilter("");
    setOrganisationTypeFilter("");
    setDatePostedFilter("any");
    setClosingDateFilter("any");
    setExperienceFilter("any");
    setSkillsFilter("");
  };

  return (
    <aside id="job-filters" className="filter-panel" aria-label="Job filters">
      <div className="filter-heading">
        <h2>Filters</h2>
        <button className="filter-close" type="button" aria-label="Hide filters" onClick={onClose}>
          <MenuIcon name="close" />
        </button>
      </div>

      <label className="filter-label" htmlFor="country-filter">Country</label>
      <select id="country-filter" value={countryFilter ?? ""} onChange={(event) => setCountryFilter(event.target.value || null)}>
        <option value="">All countries</option>
        {COUNTRY_OPTIONS.map((country) => country.code ? <option key={country.code} value={country.code}>{country.label}</option> : null)}
      </select>

      <label className="filter-label" htmlFor="organization-filter">Organization</label>
      <select id="organization-filter" value={organizationFilter} onChange={(event) => setOrganizationFilter(event.target.value)}>
        <option value="">All organizations</option>
        {organizations.map((name) => <option key={`org-${name}`} value={name}>{name}</option>)}
      </select>

      <label className="filter-label" htmlFor="job-function-filter">Job function</label>
      <select id="job-function-filter" value={jobFunctionFilter} onChange={(event) => setJobFunctionFilter(event.target.value)}>
        <option value="">All functions</option>
        {JOB_FUNCTIONS.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
      </select>

      <label className="filter-label" htmlFor="sector-filter">Sector / Theme</label>
      <select id="sector-filter" value={sectorFilter} onChange={(event) => setSectorFilter(event.target.value)}>
        <option value="">All sectors</option>
        {SECTORS.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
      </select>

      <label className="filter-label" htmlFor="seniority-filter">Seniority level</label>
      <select id="seniority-filter" value={seniorityFilter} onChange={(event) => setSeniorityFilter(event.target.value)}>
        <option value="">All levels</option>
        {SENIORITY_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
      </select>

      <label className="filter-label" htmlFor="contract-filter">Contract type</label>
      <select id="contract-filter" value={contractFilter} onChange={(event) => setContractFilter(event.target.value)}>
        <option value="">All types</option>
        {CONTRACT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>

      <label className="filter-label" htmlFor="work-arrangement-filter">Work arrangement</label>
      <select id="work-arrangement-filter" value={workArrangementFilter} onChange={(event) => setWorkArrangementFilter(event.target.value)}>
        <option value="">All arrangements</option>
        {WORK_ARRANGEMENTS.map((arrangement) => <option key={arrangement} value={arrangement}>{arrangement}</option>)}
      </select>

      <label className="filter-label" htmlFor="organisation-type-filter">Organisation type</label>
      <select id="organisation-type-filter" value={organisationTypeFilter} onChange={(event) => setOrganisationTypeFilter(event.target.value)}>
        <option value="">All types</option>
        {ORGANISATION_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>

      <label className="filter-label" htmlFor="date-posted-filter">Date posted</label>
      <select id="date-posted-filter" value={datePostedFilter} onChange={(event) => setDatePostedFilter(event.target.value)}>
        {DATE_POSTED_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>

      <label className="filter-label" htmlFor="closing-date-filter">Closing date</label>
      <select id="closing-date-filter" value={closingDateFilter} onChange={(event) => setClosingDateFilter(event.target.value)}>
        {CLOSING_DATE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>

      <label className="filter-label" htmlFor="experience-filter">Minimum experience</label>
      <select id="experience-filter" value={experienceFilter} onChange={(event) => setExperienceFilter(event.target.value)}>
        {EXPERIENCE_RANGE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>

      <label className="filter-label" htmlFor="skills-filter">Skills (comma-separated)</label>
      <input
        id="skills-filter"
        type="text"
        value={skillsFilter}
        placeholder="e.g. Python, project management"
        onChange={(event) => setSkillsFilter(event.target.value)}
      />

      {activeFilters.length > 0 && (
        <div className="filter-chips">
          <p className="filter-label">Active filters:</p>
          <div className="filter-chip-list">
            {activeFilters.map((filter, index) => <span className="filter-chip" key={`${filter}-${index}`}>{filter}</span>)}
            <button className="filter-reset" type="button" onClick={resetFilters}>Reset all</button>
          </div>
        </div>
      )}

      <div className="filter-note">
        <MenuIcon name="shield-check" className="shield-icon" />
        <div><strong>Transparent by design</strong><p>Applications always go directly to the employer.</p></div>
      </div>
    </aside>
  );
}
