import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { createJob, deleteJob, fetchRwandaSourcesNow, fetchWeWorkRemotelyJobsNow, getJob, getJobs, getManagedJobs, importJobsFromCsv, publishAllDraftJobsNow, updateJob } from "./lib/api.js";
import { getCurrentProfile, isSupabaseConfigured, sendPasswordReset, signInWithEmail, signInWithProvider, signOut, supabase } from "./lib/supabase.js";
import {
  JOB_FUNCTIONS, SECTORS, SENIORITY_LEVELS, CONTRACT_TYPES, WORK_ARRANGEMENTS,
  ORGANISATION_TYPES, DATE_POSTED_OPTIONS, CLOSING_DATE_OPTIONS,
  EXPERIENCE_RANGE_OPTIONS, COUNTRY_OPTIONS,
} from "./lib/taxonomy.js";

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="JobBridge home">
      <img src="/logo.png" alt="JobBridge" />
    </Link>
  );
}

function MenuIcon({ name, className = "" }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9"/><path d="M9 21v-7h6v7"/></>,
    internship: <><path d="m2 10 10-6 10 6-10 6-10-6Z"/><path d="M6 12v5c3.5 2.5 8.5 2.5 12 0v-5"/><path d="M22 10v6"/></>,
    graduate: <><circle cx="12" cy="8" r="5"/><path d="m8.5 12-1.5 9 5-3 5 3-1.5-9"/></>,
    saved: <path d="M6 3h12v18l-6-4-6 4V3Z"/>,
    sources: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z"/></>,
    login: <><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 3.4-6.3 8-6.3s7.2 2.1 8 6.3"/></>,
    jobs: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/></>,
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
    collapse: <path d="m15 18-6-6 6-6"/>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    plus: <><path d="M12 5v14"/><path d="M5 12h14"/></>,
    close: <><path d="m18 6-12 12"/><path d="m6 6 12 12"/></>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,
    moon: <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>,
    external: <><path d="M14 3h7v7"/><path d="m10 14 11-11"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/></>,
    bookmark: <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4Z"/>,
    "map-pin": <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    filter: <><path d="M4 7h16M7 12h10M10 17h4"/></>,
    "shield-check": <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/></>,
    pencil: <><path d="m15 5 4 4"/><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20Z"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v7m6-7v7"/></>,
    refresh: <><path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 11.6-2L20 12M4 12l2.9 5a7 7 0 0 0 11.6-2"/></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    loader: <><path d="M21 12a9 9 0 1 1-6.2-8.6"/></>,
    "check-circle": <><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></>,
    "alert-circle": <><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></>,
    "search-off": <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5M8 8l5.5 5.5"/></>,
  };
  return <svg className={`menu-icon ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

function SignOutButton({ className, onMobileClose }) {
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOut();
      onMobileClose?.();
      navigate("/", { replace: true });
    } catch (error) {
      setSignOutError(error.message);
    }
  };

  return (
    <>
      <button className={className} type="button" onClick={handleSignOut}>
        <MenuIcon name="logout" /><span className="sidebar-label">Log out</span>
      </button>
      {signOutError && <p className="signout-error" role="alert">{signOutError}</p>}
    </>
  );
}

function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose, isLoggedIn }) {
  return (
    <>
      {mobileOpen && <button className="sidebar-overlay" type="button" aria-label="Close navigation" onClick={onMobileClose} />}
      <aside id="jobbridge-sidebar" className={`left-sidebar ${collapsed ? "left-sidebar-collapsed" : ""} ${mobileOpen ? "left-sidebar-mobile-open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-brand-row">
          <Link className="sidebar-brand" to="/" aria-label="JobBridge home" onClick={onMobileClose}>
            <img className="sidebar-logo-full" src="/logo.png" alt="JobBridge" />
            <img className="sidebar-logo-mark" src="/favicon.png" alt="" />
          </Link>
          <button className="sidebar-collapse" type="button" aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} aria-expanded={!collapsed} aria-controls="jobbridge-sidebar" onClick={onToggle}>
            <MenuIcon name="collapse" />
          </button>
          <button className="sidebar-mobile-close" type="button" aria-label="Close navigation" onClick={onMobileClose}><MenuIcon name="close" /></button>
        </div>
        <Link className="sidebar-post-link" to={isLoggedIn ? "/dashboard" : "/login"} onClick={onMobileClose}><MenuIcon name="plus" /><span className="sidebar-label">{isLoggedIn ? "Dashboard" : "For Employers"}</span></Link>
        <nav className="sidebar-nav" aria-label="Explore JobBridge">
          <p className="sidebar-section-label">EXPLORE</p>
          <NavLink to="/" end title="Home" onClick={onMobileClose}><MenuIcon name="home" /><span className="sidebar-label">Home</span></NavLink>
          <NavLink to="/internships" title="Internships" onClick={onMobileClose}><MenuIcon name="internship" /><span className="sidebar-label">Internships</span></NavLink>
          <NavLink to="/jobs" title="Jobs" onClick={onMobileClose}><MenuIcon name="jobs" /><span className="sidebar-label">Jobs</span></NavLink>
          <NavLink to="/graduate-jobs" title="Graduate Jobs" onClick={onMobileClose}><MenuIcon name="graduate" /><span className="sidebar-label">Graduate Jobs</span></NavLink>
          <NavLink to="/saved" title="Saved Jobs" onClick={onMobileClose}><MenuIcon name="saved" /><span className="sidebar-label">Saved Jobs</span></NavLink>
          <NavLink to="/dashboard" title="Dashboard" onClick={onMobileClose}><MenuIcon name="dashboard" /><span className="sidebar-label">Dashboard</span></NavLink>
          <NavLink to="/sources" title="About" onClick={onMobileClose}><MenuIcon name="sources" /><span className="sidebar-label">About</span></NavLink>
        </nav>
        <div className="sidebar-promo">
          <MenuIcon name="sparkles" className="sidebar-promo-mark" />
          <div className="sidebar-label"><strong>Find work that matters</strong><p>Curated public opportunities from organizations worldwide.</p></div>
        </div>
        {isLoggedIn
          ? <SignOutButton className="sidebar-login-link sidebar-signout" onMobileClose={onMobileClose} />
          : <Link className="sidebar-login-link" to="/login" onClick={onMobileClose}><MenuIcon name="login" /><span className="sidebar-label">Log in</span></Link>}
      </aside>
    </>
  );
}

function Header({ onToggleNavigation, navigationOpen, theme, onToggleTheme, isLoggedIn }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");
  useEffect(() => setSearchText(searchParams.get("q") || ""), [searchParams]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="mobile-nav-toggle" type="button" aria-label={navigationOpen ? "Close navigation" : "Open navigation"} aria-expanded={navigationOpen} aria-controls="jobbridge-sidebar" onClick={onToggleNavigation}>
          <span /><span /><span />
        </button>
        <Link className="header-mobile-brand" to="/" aria-label="JobBridge home">
          <img src="/favicon.png" alt="" />
        </Link>
        <form className="header-search" role="search" onSubmit={(event) => {
          event.preventDefault();
          const query = searchText.trim();
          navigate(query ? `/?q=${encodeURIComponent(query)}` : "/");
        }}>
          <MenuIcon name="search" />
          <input
            type="search"
            aria-label="Search opportunities"
            placeholder="Search opportunities"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </form>
        <div className="header-actions">
          {!isLoggedIn && <Link className="employer-link" to="/login">For Employers</Link>}
          <button
            className="theme-toggle"
            type="button"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            aria-pressed={theme === "dark"}
            onClick={onToggleTheme}
          >
            <MenuIcon name={theme === "dark" ? "sun" : "moon"} />
            <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          {isLoggedIn
            ? <Link className="header-login" to="/dashboard"><MenuIcon name="dashboard" />Dashboard</Link>
            : <Link className="header-login" to="/login"><MenuIcon name="login" />Log in</Link>}
        </div>
      </div>
    </header>
  );
}

function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "Not specified";
  return new Intl.DateTimeFormat("en", options).format(new Date(value));
}

function isExpired(job) {
  return Boolean(job.deadline_at && new Date(job.deadline_at).getTime() < Date.now());
}

function deadlineLabel(job) {
  if (!job.deadline_at) return "Deadline not listed";
  if (isExpired(job)) return "Deadline passed";
  const daysLeft = Math.ceil((new Date(job.deadline_at).getTime() - Date.now()) / 86400000);
  if (daysLeft <= 7) return `Closes in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  return `Closes ${formatDate(job.deadline_at, { day: "numeric", month: "short" })}`;
}

function formatSalary(job) {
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

function getSavedJobs() {
  try {
    const saved = JSON.parse(localStorage.getItem("jobbridge-saved-jobs") || "[]");
    return Array.isArray(saved) ? saved.filter((slug) => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

function saveJob(job) {
  const saved = getSavedJobs();
  const next = saved.includes(job.slug)
    ? saved.filter((slug) => slug !== job.slug)
    : [...saved, job.slug];
  localStorage.setItem("jobbridge-saved-jobs", JSON.stringify(next));
  window.dispatchEvent(new Event("jobbridge-saved-change"));
  return next;
}

function ApplyLink({ job, className = "button button-primary" }) {
  const target = job.official_apply_url;
  if (!target || isExpired(job)) {
    return <span className={`${className} button-disabled`} aria-disabled="true">
      {isExpired(job) ? "Applications closed" : "Application link unavailable"}
    </span>;
  }
  return (
    <a className={className} href={target} target="_blank" rel="noopener noreferrer">
      Apply on Official Portal <MenuIcon name="external" />
    </a>
  );
}

function OrganizationImage({ job, large = false }) {
  const [failed, setFailed] = useState(false);
  const markClass = `organization-mark${large ? " organization-mark-large" : ""}`;
  if (job.image_url && !failed) {
    return (
      <img
        className={`organization-image${large ? " organization-image-large" : ""}`}
        src={job.image_url}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }
  return <div className={markClass} aria-hidden="true">{job.organization.slice(0, 1)}</div>;
}

function JobCard({ job }) {
  const [saved, setSaved] = useState(() => getSavedJobs().includes(job.slug));
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const syncSavedState = () => setSaved(getSavedJobs().includes(job.slug));
    window.addEventListener("jobbridge-saved-change", syncSavedState);
    return () => window.removeEventListener("jobbridge-saved-change", syncSavedState);
  }, [job.slug]);

  const toggleSaved = () => {
    setSaveError("");
    try {
      const next = saveJob(job);
      setSaved(next.includes(job.slug));
    } catch (error) {
      setSaveError(`Could not update saved jobs: ${error.message}`);
    }
  };
  return (
    <article className="job-card">
      <div className="job-card-top">
        <OrganizationImage job={job} />
        <div className="job-card-heading">
          <p className="organization-name">{job.organization}</p>
          <h2><Link to={`/jobs/${job.slug}`}>{job.title}</Link></h2>
        </div>
        <button
          className={`save-button ${saved ? "save-button-active" : ""}`}
          type="button"
          aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
          aria-pressed={saved}
          title={saved ? "Remove saved job" : "Save job"}
          onClick={toggleSaved}
        >
          <MenuIcon name="bookmark" />
        </button>
      </div>
      {saveError && <p className="save-error" role="alert">{saveError}</p>}
      <div className="job-meta">
        <span><MenuIcon name="map-pin" /> {job.location}</span>
        <span><MenuIcon name="briefcase" /> {job.contract_type}</span>
        {job.employment_schedule && job.employment_schedule !== "not specified" && (
          <span>{job.employment_schedule}</span>
        )}
        <span><MenuIcon name="calendar" /> Posted {formatDate(job.posted_at, { day: "numeric", month: "short" })}</span>
      </div>
      <div className="job-tags">
        {job.job_function_primary && <span className="job-tag">{job.job_function_primary}</span>}
        {(job.sectors && job.sectors[0]) && <span className="job-tag">{job.sectors[0]}</span>}
        {job.seniority_level && <span className="job-tag">{job.seniority_level}</span>}
        {job.work_arrangement && job.work_arrangement !== "Not specified" && <span className="job-tag">{job.work_arrangement}</span>}
        {formatSalary(job) && <span className="job-tag job-tag-salary">{formatSalary(job)}</span>}
        {(job.skills && job.skills.slice(0, 2)) && job.skills.slice(0, 2).map((skill, idx) => <span key={idx} className="job-tag">{skill}</span>)}
      </div>
      <p className="job-summary">{job.summary}</p>
      <div className="job-card-footer">
        <div className="card-footer-info">
          <span className={`deadline ${isExpired(job) ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</span>
          {job.source_name && <span className="source-attribution">Source: {job.source_name}</span>}
        </div>
        <div className="job-card-actions">
          <Link className="button button-secondary" to={`/jobs/${job.slug}`}>View job</Link>
          <ApplyLink job={job} />
        </div>
      </div>
    </article>
  );
}

function JobCardSkeleton() {
  return (
    <article className="job-card job-card-skeleton" aria-hidden="true">
      <div className="job-card-top">
        <span className="skeleton-block skeleton-logo" />
        <div className="job-card-heading">
          <span className="skeleton-line skeleton-line-short" />
          <span className="skeleton-line skeleton-line-title" />
        </div>
      </div>
      <div className="skeleton-line skeleton-line-meta" />
      <div className="skeleton-line skeleton-line-summary" />
      <div className="skeleton-line skeleton-line-footer" />
    </article>
  );
}

function FilterPanel({
  onClose,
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
  if (datePostedFilter !== "any") activeFilters.push(`Posted: ${DATE_POSTED_OPTIONS.find(o => o.value === datePostedFilter)?.label}`);
  if (closingDateFilter !== "any") activeFilters.push(`Closing: ${CLOSING_DATE_OPTIONS.find(o => o.value === closingDateFilter)?.label}`);
  if (experienceFilter !== "any") activeFilters.push(`Experience: ${EXPERIENCE_RANGE_OPTIONS.find(o => o.value === experienceFilter)?.label}`);
  if (skillsFilter.trim()) activeFilters.push(`Skills: ${skillsFilter}`);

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
        {COUNTRY_OPTIONS.map((c) => c.code ? <option key={c.code} value={c.code}>{c.label}</option> : null)}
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
        {WORK_ARRANGEMENTS.map((arr) => <option key={arr} value={arr}>{arr}</option>)}
      </select>

      <label className="filter-label" htmlFor="organisation-type-filter">Organisation type</label>
      <select id="organisation-type-filter" value={organisationTypeFilter} onChange={(event) => setOrganisationTypeFilter(event.target.value)}>
        <option value="">All types</option>
        {ORGANISATION_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>

      <label className="filter-label" htmlFor="date-posted-filter">Date posted</label>
      <select id="date-posted-filter" value={datePostedFilter} onChange={(event) => setDatePostedFilter(event.target.value)}>
        {DATE_POSTED_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>

      <label className="filter-label" htmlFor="closing-date-filter">Closing date</label>
      <select id="closing-date-filter" value={closingDateFilter} onChange={(event) => setClosingDateFilter(event.target.value)}>
        {CLOSING_DATE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>

      <label className="filter-label" htmlFor="experience-filter">Minimum experience</label>
      <select id="experience-filter" value={experienceFilter} onChange={(event) => setExperienceFilter(event.target.value)}>
        {EXPERIENCE_RANGE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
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
            {activeFilters.map((filter, index) => (
              <span className="filter-chip" key={`${filter}-${index}`}>{filter}</span>
            ))}
            <button
              className="filter-reset"
              onClick={() => {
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
              }}
            >
              Reset all
            </button>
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

function JobBrowseNav() {
  const links = [
    { to: "/jobs", label: "All jobs", icon: "jobs" },
    { to: "/internships", label: "Internships", icon: "internship" },
    { to: "/graduate-jobs", label: "Graduate roles", icon: "graduate" },
    { to: "/saved", label: "Saved jobs", icon: "saved" },
  ];

  return (
    <nav className="job-browse-nav" aria-label="Browse job categories">
      {links.map(({ to, label, icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => `job-browse-link${isActive ? " job-browse-link-active" : ""}`}>
          <MenuIcon name={icon} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function JobCollection({ eyebrow, title, jobs, onBrowse }) {
  if (!jobs?.length) return null;

  return (
    <section className="job-collection" aria-labelledby={`collection-${eyebrow.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
      <div className="collection-heading">
        <div>
          <p className="eyebrow-small">{eyebrow}</p>
          <h2 id={`collection-${eyebrow.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{title}</h2>
        </div>
        {onBrowse && (
          <button className="collection-link" type="button" onClick={onBrowse}>
            Browse all <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
      <div className="job-collection-grid">
        {jobs.slice(0, 3).map((job) => <JobCard key={job.id} job={job} />)}
      </div>
    </section>
  );
}

function HomePage({ jobs, loading, jobsError, menuMode = "home" }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get("q") || "";

  // Filter state
  const [locationFilter, setLocationFilter] = useState("All locations");
  const [countryFilter, setCountryFilter] = useState(null);
  const [organizationFilter, setOrganizationFilter] = useState("");
  const [jobFunctionFilter, setJobFunctionFilter] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [seniorityFilter, setSeniorityFilter] = useState("");
  const [contractFilter, setContractFilter] = useState("");
  const [workArrangementFilter, setWorkArrangementFilter] = useState("");
  const [organisationTypeFilter, setOrganisationTypeFilter] = useState("");
  const [datePostedFilter, setDatePostedFilter] = useState("any");
  const [closingDateFilter, setClosingDateFilter] = useState("any");
  const [experienceFilter, setExperienceFilter] = useState("any");
  const [skillsFilter, setSkillsFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [heroSearch, setHeroSearch] = useState(query);
  const [heroLocation, setHeroLocation] = useState("");

  useEffect(() => setHeroSearch(query), [query]);

  // Derived filter lists from jobs
  const organizations = [...new Set(jobs.map((job) => job.organization))].sort();
  const jobFunctions = [...new Set(jobs.map((job) => job.job_function_primary).filter(Boolean))].sort();
  const allSectors = [...new Set(jobs.flatMap((job) => job.sectors || []).filter(Boolean))].sort();
  const seniorityLevels = [...new Set(jobs.map((job) => job.seniority_level).filter(Boolean))].sort();
  const contractTypes = [...new Set(jobs.map((job) => job.contract_type).filter(Boolean))].sort();
  const workArrangements = [...new Set(jobs.map((job) => job.work_arrangement).filter(Boolean))].sort();
  const organisationTypes = [...new Set(jobs.map((job) => job.organisation_type).filter(Boolean))].sort();
  const allSkills = [...new Set(jobs.flatMap((job) => job.skills || []).filter(Boolean))].sort();
  const allCountries = [...new Set(jobs.map((job) => job.country_code).filter(Boolean))].sort();
  const categoryOptions = [...new Set(
    jobs.flatMap((job) => [job.job_function_primary, ...(job.sectors || [])]).filter(Boolean),
  )].slice(0, 8);
  const remoteJobs = jobs.filter((job) =>
    /remote/i.test(job.work_arrangement || "") ||
    /remote/i.test(job.location_type || "") ||
    /remote/i.test(job.location || ""),
  ).slice(0, 3);
  const featuredJobs = [...jobs]
    .filter((job) => !isExpired(job))
    .sort((a, b) => new Date(b.posted_at) - new Date(a.posted_at))
    .slice(0, 3);

  const now = Date.now();
  const visibleJobs = useMemo(() => {
    const search = query.trim().toLowerCase();
    const skillsSet = skillsFilter.trim()
      ? new Set(skillsFilter.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))
      : null;

    const experienceMin = experienceFilter !== "any" ? Number(experienceFilter) : null;

    const datePostedCutoff = (() => {
      const days = datePostedFilter === "24h" ? 1 : datePostedFilter === "3d" ? 3 : datePostedFilter === "7d" ? 7 : datePostedFilter === "30d" ? 30 : null;
      return days ? now - days * 24 * 60 * 60 * 1000 : null;
    })();

    const closingDateCutoff = (() => {
      const days = closingDateFilter === "7d" ? 7 : closingDateFilter === "14d" ? 14 : closingDateFilter === "30d" ? 30 : null;
      return days ? now + days * 24 * 60 * 60 * 1000 : null;
    })();

    return jobs
      .filter((job) => {
        if (isExpired(job)) return false;

        const matchesMenu = menuMode === "internships"
          ? job.contract_type === "Internship / Traineeship"
          : menuMode === "graduate"
            ? job.contract_type === "Entry level"
            : true;

        const matchesSearch = !search || [job.title, job.organization, job.category, job.summary]
          .some((value) => value.toLowerCase().includes(search));

        const matchesSkills = !skillsSet
          ? true
          : (job.skills || []).some((skill) => skillsSet.has(skill.toLowerCase()));

        const matchesLocation = locationFilter === "All locations"
          || job.location_type === locationFilter
          || job.city === locationFilter
          || job.location === locationFilter;

        const matchesCountry = countryFilter === null
          || job.country_code === countryFilter;

        return matchesMenu && matchesSearch && matchesSkills && matchesLocation && matchesCountry &&
          (!organizationFilter || job.organization === organizationFilter) &&
          (!jobFunctionFilter || job.job_function_primary === jobFunctionFilter) &&
          (!sectorFilter || (job.sectors || []).includes(sectorFilter)) &&
          (!seniorityFilter || job.seniority_level === seniorityFilter) &&
          (!contractFilter || job.contract_type === contractFilter) &&
          (!workArrangementFilter || job.work_arrangement === workArrangementFilter) &&
          (!organisationTypeFilter || job.organisation_type === organisationTypeFilter) &&
          (!datePostedCutoff || new Date(job.posted_at).getTime() >= datePostedCutoff) &&
          (!closingDateCutoff || job.deadline_at && new Date(job.deadline_at).getTime() <= closingDateCutoff) &&
          (experienceMin === null || (job.experience_min_years !== null && job.experience_min_years >= experienceMin));
      })
      .sort((a, b) => sort === "closing"
        ? new Date(a.deadline_at || "9999-12-31") - new Date(b.deadline_at || "9999-12-31")
        : new Date(b.posted_at) - new Date(a.posted_at));
  }, [jobs, query, locationFilter, countryFilter, organizationFilter, jobFunctionFilter,
    sectorFilter, seniorityFilter, contractFilter, workArrangementFilter, organisationTypeFilter,
    datePostedFilter, closingDateFilter, experienceFilter, skillsFilter, sort, menuMode]);

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy-block">
            <p className="eyebrow"><MenuIcon name="briefcase" className="eyebrow-star" /> OPPORTUNITIES ACROSS AFRICA AND BEYOND</p>
            <h1>Find work that<br /><span>moves you forward.</span></h1>
            <p className="hero-copy">Discover openings from organizations and public job sources, then apply directly on the official portal.</p>
          </div>
          <form
            className="hero-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const nextQuery = heroSearch.trim();
              setLocationFilter(heroLocation.trim() || "All locations");
              navigate(nextQuery ? `/?q=${encodeURIComponent(nextQuery)}` : "/");
            }}
          >
            <label className="hero-search-field">
              <span>What</span>
              <div>
                <MenuIcon name="search" />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(event) => setHeroSearch(event.target.value)}
                  placeholder="Job title, skill, or organization"
                  aria-label="Job title, skill, or organization"
                />
              </div>
            </label>
            <label className="hero-search-field hero-search-location">
              <span>Where</span>
              <div>
                <MenuIcon name="map-pin" />
                <input
                  type="text"
                  value={heroLocation}
                  onChange={(event) => setHeroLocation(event.target.value)}
                  placeholder="City or country"
                  aria-label="City or country"
                />
              </div>
            </label>
            <button className="hero-search-button" type="submit">
              <MenuIcon name="search" />
              Search jobs
            </button>
          </form>
        </div>
      </section>

      <main className="page-shell">
        <JobBrowseNav />
        {categoryOptions.length > 0 && (
          <section className="category-discovery" aria-labelledby="category-discovery-title">
            <div className="category-heading">
              <p className="eyebrow-small">EXPLORE BY FIELD</p>
              <h2 id="category-discovery-title">Roles across professional fields</h2>
            </div>
            <div className="category-list">
              {categoryOptions.map((category) => (
                <button
                  className="category-chip"
                  type="button"
                  key={category}
                  onClick={() => {
                    const isJobFunction = jobs.some((job) => job.job_function_primary === category);
                    setJobFunctionFilter(isJobFunction ? category : "");
                    setSectorFilter(isJobFunction ? "" : category);
                    setFiltersOpen(true);
                    document.getElementById("job-filters")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <span>{category}</span>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="location-strip" aria-label="Filter by country">
          {COUNTRY_OPTIONS.map((c) => {
            if (!c.code) return null;
            return (
              <button
                className={`location-pill ${countryFilter === c.code ? "location-pill-active" : ""}`}
                key={c.code}
                type="button"
                onClick={() => setCountryFilter(c.code)}
                aria-pressed={countryFilter === c.code}
              >{c.label}</button>
            );
          })}
        </div>
        {!loading && !jobsError && !query && (
          <div className="discovery-sections">
            <JobCollection
              eyebrow="NEWLY PUBLISHED"
              title="Recent opportunities"
              jobs={featuredJobs}
              onBrowse={() => {
                setSort("newest");
                document.querySelector(".results")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
            {remoteJobs.length > 0 && (
              <JobCollection
                eyebrow="WORK FROM ANYWHERE"
                title="Remote opportunities"
                jobs={remoteJobs}
                onBrowse={() => {
                  setWorkArrangementFilter("Remote");
                  setFiltersOpen(true);
                  document.querySelector(".results")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
            )}
          </div>
        )}
        <div className={`board-layout ${filtersOpen ? "board-layout-filter-open" : "board-layout-filter-hidden"}`}>
          {filtersOpen && (
            <FilterPanel
              onClose={() => setFiltersOpen(false)}
              locationFilter={locationFilter}
              setLocationFilter={setLocationFilter}
              countryFilter={countryFilter}
              setCountryFilter={setCountryFilter}
              organizationFilter={organizationFilter}
              setOrganizationFilter={setOrganizationFilter}
              jobFunctionFilter={jobFunctionFilter}
              setJobFunctionFilter={setJobFunctionFilter}
              sectorFilter={sectorFilter}
              setSectorFilter={setSectorFilter}
              seniorityFilter={seniorityFilter}
              setSeniorityFilter={setSeniorityFilter}
              contractFilter={contractFilter}
              setContractFilter={setContractFilter}
              workArrangementFilter={workArrangementFilter}
              setWorkArrangementFilter={setWorkArrangementFilter}
              organisationTypeFilter={organisationTypeFilter}
              setOrganisationTypeFilter={setOrganisationTypeFilter}
              datePostedFilter={datePostedFilter}
              setDatePostedFilter={setDatePostedFilter}
              closingDateFilter={closingDateFilter}
              setClosingDateFilter={setClosingDateFilter}
              experienceFilter={experienceFilter}
              setExperienceFilter={setExperienceFilter}
              skillsFilter={skillsFilter}
              setSkillsFilter={setSkillsFilter}
              organizations={organizations}
            />
          )}
          <section className="results" aria-labelledby="results-title">
            <div className="results-heading">
              <div>
                <p className="eyebrow-small">OPPORTUNITIES AROUND THE WORLD</p>
                <h2 id="results-title">
                  {menuMode === "internships" ? "Internship opportunities" : menuMode === "graduate" ? "Graduate opportunities" : "Find your next role"}
                </h2>
                <p className="result-count">
                  {loading ? "Loading opportunities..." : `${visibleJobs.length} open ${visibleJobs.length === 1 ? "position" : "positions"}`}
                </p>
              </div>
              <div className="results-actions">
                <button
                  className="filter-toggle"
                  type="button"
                  aria-expanded={filtersOpen}
                  aria-controls="job-filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <MenuIcon name="filter" />
                  Filters
                </button>
                <label className="sort-control">Sort by
                  <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort jobs">
                    <option value="newest">Newest</option>
                    <option value="closing">Closing soon</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="job-list">
              {loading
                ? <div className="job-skeleton-list" role="status" aria-label="Loading job listings">
                    {Array.from({ length: 4 }, (_, index) => <JobCardSkeleton key={index} />)}
                  </div>
                : jobsError
                  ? <p className="api-message" role="alert">Could not load opportunities: {jobsError}</p>
                  : visibleJobs.length
                ? visibleJobs.map((job) => <JobCard key={job.id} job={job} />)
                : <div className="empty-state"><MenuIcon name="search-off" className="empty-icon" /><h3>No matching opportunities</h3><p>Try a different keyword or clear one of your filters.</p></div>}
            </div>
            <p className="demo-disclaimer">Always confirm the role, deadline, and application process on the official employer or source portal.</p>
          </section>
        </div>
        <section className="discovery-trust" aria-labelledby="discovery-trust-title">
          <div className="trust-heading">
            <p className="eyebrow-small">HOW JOBBRIDGE WORKS</p>
            <h2 id="discovery-trust-title">From discovery to application, with less friction</h2>
          </div>
          <div className="trust-grid">
            <article>
              <span>01</span>
              <h3>Discover opportunities</h3>
              <p>Browse roles from public sources and approved employer submissions.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Review clearly</h3>
              <p>Compare location, role, source, deadline, and available job details in one place.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Apply on the official portal</h3>
              <p>Continue directly to the employer or source application destination.</p>
            </article>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function JobDetailPage({ jobs = [] }) {
  const { slug } = useParams();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [jobError, setJobError] = useState("");
  const [saved, setSaved] = useState(() => getSavedJobs().includes(slug));
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const syncSavedState = () => setSaved(getSavedJobs().includes(slug));
    window.addEventListener("jobbridge-saved-change", syncSavedState);
    return () => window.removeEventListener("jobbridge-saved-change", syncSavedState);
  }, [slug]);

  useEffect(() => {
    let active = true;
    setJob(null);
    setJobError("");
    setLoading(true);
    getJob(slug)
      .then((result) => {
        if (active) setJob(result);
      })
      .catch((error) => {
        if (active) setJobError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return <main className="not-found"><p className="api-message" role="status">Loading opportunity...</p></main>;
  }
  if (jobError) {
    return <main className="not-found"><p className="eyebrow-small">UNABLE TO LOAD OPPORTUNITY</p><p role="alert">{jobError}</p><Link className="button button-primary" to="/">Back to jobs</Link></main>;
  }
  if (!job) {
    return <main className="not-found"><p className="eyebrow-small">OPPORTUNITY NOT FOUND</p><h1>This job may have moved.</h1><p>Browse current opportunities to find another role.</p><Link className="button button-primary" to="/">Back to jobs</Link></main>;
  }
  const expired = isExpired(job);
  const relatedJobs = jobs
    .filter((candidate) =>
      candidate.slug !== job.slug &&
      !isExpired(candidate) &&
      (
        candidate.organization === job.organization ||
        candidate.job_function_primary === job.job_function_primary ||
        (candidate.sectors || []).some((sector) => (job.sectors || []).includes(sector))
      ),
    )
    .slice(0, 3);
  const toggleSaved = () => {
    setSaveError("");
    try {
      const next = saveJob(job);
      setSaved(next.includes(job.slug));
    } catch (error) {
      setSaveError(`Could not update saved jobs: ${error.message}`);
    }
  };
  return (
    <>
      <main className="detail-shell">
        <Link className="back-link" to="/"><MenuIcon name="collapse" /> <span>All opportunities</span></Link>
        {expired && <div className="expired-banner" role="status">This opportunity has passed its listed deadline. Check the employer portal for updates.</div>}
        <div className="detail-grid">
          <article className="detail-main">
            <div className="detail-org-row">
              <OrganizationImage job={job} large />
              <p className="organization-name">{job.organization}</p>
              <button
                className={`detail-save-button ${saved ? "detail-save-button-active" : ""}`}
                type="button"
                aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
                aria-pressed={saved}
                onClick={toggleSaved}
              >
                <MenuIcon name="bookmark" />
                <span>{saved ? "Saved" : "Save job"}</span>
              </button>
            </div>
            {saveError && <p className="save-error" role="alert">{saveError}</p>}
            <h1>{job.title}</h1>
            <div className="detail-meta">
              <span><MenuIcon name="map-pin" /> {job.location}</span>
              <span><MenuIcon name="briefcase" /> {job.contract_type}</span>
              <span><MenuIcon name="calendar" /> Posted {formatDate(job.posted_at)}</span>
              <span><MenuIcon name="shield-check" /> {job.job_function_primary || "Not specified"}</span>
              <span><MenuIcon name="filter" /> {job.seniority_level || "Not specified"}</span>
              <span><MenuIcon name="map-pin" /> {job.work_arrangement || "Not specified"}</span>
            </div>
            <div className="detail-apply-mobile"><ApplyLink job={job} /></div>
            <section className="detail-section">
              <h2>About the role</h2>
              <p>{job.summary}</p>
            </section>
            {job.description && (
              <section className="detail-section">
                <h2>Full job description</h2>
                <p className="job-description">{job.description}</p>
              </section>
            )}
            <section className="detail-section">
              <h2>Responsibilities</h2>
              <ul>{job.responsibilities.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
            </section>
            <section className="detail-section">
              <h2>Qualifications</h2>
              <ul>{job.qualifications.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
            </section>
            <div className="detail-attribution">
              <MenuIcon name="shield-check" className="shield-icon" />
              <p><strong>Apply directly with the employer.</strong><br />JobBridge shares opportunity details and links you to the official application portal.</p>
            </div>
          </article>
          <aside className="detail-sidebar">
            <div className="summary-panel">
              <p className="eyebrow-small">ROLE SUMMARY</p>
              <dl>
                <div><dt>Location</dt><dd>{job.location}</dd></div>
                <div><dt>Contract</dt><dd>{job.contract_type}</dd></div>
                <div><dt>Job function</dt><dd>{job.job_function_primary || "Not specified"}</dd></div>
                <div><dt>Sector</dt><dd>{(job.sectors && job.sectors.length) ? job.sectors.join(", ") : "Not specified"}</dd></div>
                <div><dt>Seniority</dt><dd>{job.seniority_level || "Not specified"}</dd></div>
                <div><dt>Work arrangement</dt><dd>{job.work_arrangement || "Not specified"}</dd></div>
                <div><dt>Organisation type</dt><dd>{job.organisation_type || "Not specified"}</dd></div>
                <div><dt>Experience</dt><dd>{job.experience_min_years !== null && job.experience_min_years !== undefined ? `${job.experience_min_years}+ years` : "Not specified"}</dd></div>
                <div><dt>Posted</dt><dd>{formatDate(job.posted_at)}</dd></div>
                <div><dt>Deadline</dt><dd className={expired ? "deadline-expired" : "deadline"}>{formatDate(job.deadline_at)}</dd></div>
                {job.source_name && <div><dt>Source</dt><dd>{job.source_name}</dd></div>}
              </dl>
              {(job.skills && job.skills.length) && (
                <div className="detail-skills">
                  <p className="eyebrow-small">Skills</p>
                  <div className="detail-skill-list">
                    {job.skills.map((skill, index) => (
                      <span className="detail-skill" key={`${skill}-${index}`}>{skill}</span>
                    ))}
                  </div>
                </div>
              )}
              <p className={`deadline-status ${expired ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</p>
              <ApplyLink job={job} />
              <p className="external-note">You will continue to the employer's website to apply.</p>
            </div>
          </aside>
        </div>
        {relatedJobs.length > 0 && (
          <section className="related-opportunities" aria-labelledby="related-opportunities-title">
            <div className="related-heading">
              <p className="eyebrow-small">CONTINUE EXPLORING</p>
              <h2 id="related-opportunities-title">Related opportunities</h2>
            </div>
            <div className="related-grid">
              {relatedJobs.map((relatedJob) => <JobCard key={relatedJob.id} job={relatedJob} />)}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Brand />
        <p>Connecting people to meaningful work.</p>
        <span>(c) {new Date().getFullYear()} JobBridge</span>
      </div>
    </footer>
  );
}

function SourcesPage() {
  const sources = [
    {
      name: "ReliefWeb",
      description: "Rwanda humanitarian and emergency-response job opportunities.",
      url: "https://reliefweb.int/jobs",
    },
    {
      name: "We Work Remotely",
      description: "Remote roles from selected We Work Remotely RSS categories.",
      url: "https://weworkremotely.com",
    },
    {
      name: "Jobicy",
      description: "Remote job opportunities from Jobicy's public feed.",
      url: "https://jobicy.com/jobs",
    },
    {
      name: "Himalayas",
      description: "Remote job opportunities from Himalayas' public RSS feed.",
      url: "https://himalayas.app/jobs",
    },
    {
      name: "Devex",
      description: "Development-sector opportunities available directly on Devex.",
      url: "https://www.devex.com/jobs",
    },
  ];

  return (
    <main className="about-page">
      <p className="eyebrow-small">ABOUT JOBBRIDGE</p>
      <h1>Find meaningful work, all in one place.</h1>
      <p className="about-intro">JobBridge brings opportunities together so you can discover roles from trusted job boards and apply through the organization's official process.</p>
      <section className="source-directory" aria-labelledby="job-sources-title">
        <p className="eyebrow-small">OUR SOURCES</p>
        <h2 id="job-sources-title">Where opportunities come from</h2>
        <div className="source-directory-grid">
          {sources.map((source) => (
            <article className="source-provider" key={source.name}>
              <h3>{source.name}</h3>
              <p>{source.description}</p>
              <a className="text-link" href={source.url} target="_blank" rel="noopener noreferrer">
                Visit {source.name} <MenuIcon name="external" />
              </a>
            </article>
          ))}
        </div>
      </section>
      <p className="about-note">JobBridge is an independent job discovery platform and is not affiliated with these source websites. Always confirm role details and deadlines with the hiring organization.</p>
      <Link className="button button-secondary sources-browse-link" to="/">Browse opportunities</Link>
    </main>
  );
}

function dashboardPathForRole(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "employer") return "/employer/dashboard";
  return "/dashboard";
}

function LoginPage() {
  const navigate = useNavigate();
  const [authNotice, setAuthNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingProvider, setPendingProvider] = useState("");
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(supabase));
  const [hasSession, setHasSession] = useState(false);
  const authPopupRef = useRef(null);
  const popupWatchRef = useRef(null);
  const providers = [
    { id: "google", name: "Google" },
    { id: "linkedin", name: "LinkedIn" },
    { id: "microsoft", name: "Microsoft" },
  ];

  const clearPopupWatch = () => {
    if (popupWatchRef.current) {
      window.clearTimeout(popupWatchRef.current);
      popupWatchRef.current = null;
    }
  };

  const closeAuthPopup = () => {
    clearPopupWatch();
    if (authPopupRef.current && !authPopupRef.current.closed) authPopupRef.current.close();
    authPopupRef.current = null;
  };

  const watchAuthPopup = () => {
    const popup = authPopupRef.current;
    if (!popup) return;
    if (popup.closed) {
      authPopupRef.current = null;
      popupWatchRef.current = null;
      setPendingProvider("");
      getCurrentProfile()
        .then((user) => {
          setAuthNotice(`Signed in as ${user.email} (${user.role}).`);
          navigate(dashboardPathForRole(user.role), { replace: true });
        })
        .catch(() => setAuthNotice("The sign-in popup was closed before authentication completed."));
      return;
    }
    popupWatchRef.current = window.setTimeout(watchAuthPopup, 500);
  };

  useEffect(() => {
    let active = true;
    const isPopup = Boolean(window.opener && window.opener !== window);
    const callbackError = new URLSearchParams(window.location.search).get("error_description")
      || new URLSearchParams(window.location.search).get("error");

    if (callbackError) {
      if (isPopup) {
        window.opener.postMessage({ type: "jobbridge-oauth-error", message: callbackError }, window.location.origin);
        window.close();
      } else {
        setAuthNotice(`Sign-in failed: ${callbackError}`);
        setIsCheckingSession(false);
      }
      return undefined;
    }
    if (!supabase) {
      setIsCheckingSession(false);
      return undefined;
    }

    const finishPopupSignIn = () => {
      if (!active) return;
      closeAuthPopup();
      setPendingProvider("");
      getCurrentProfile()
        .then((user) => {
          if (!active) return;
          setAuthNotice(`Signed in as ${user.email} (${user.role}).`);
          navigate(dashboardPathForRole(user.role), { replace: true });
        })
        .catch((error) => {
          if (active) setAuthNotice(`Sign-in completed, but the API access check failed: ${error.message}`);
        });
    };

    const handlePopupMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== authPopupRef.current) return;
      if (event.data?.type === "jobbridge-oauth-success") {
        finishPopupSignIn();
      } else if (event.data?.type === "jobbridge-oauth-error") {
        closeAuthPopup();
        setPendingProvider("");
        setAuthNotice(`Sign-in failed: ${event.data.message}`);
      }
    };
    window.addEventListener("message", handlePopupMessage);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setHasSession(Boolean(session));
      if (event === "SIGNED_IN" && session && authPopupRef.current && !isPopup) {
        window.setTimeout(finishPopupSignIn, 0);
      }
    });

    supabase.auth.getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) throw error;
        if (!data.session) {
          setIsCheckingSession(false);
          return;
        }
        setHasSession(true);
        const user = await getCurrentProfile();
        if (!active) return;
        if (isPopup) {
          window.opener.postMessage({ type: "jobbridge-oauth-success" }, window.location.origin);
          window.close();
        } else {
          navigate(dashboardPathForRole(user.role), { replace: true });
        }
      })
      .catch((error) => {
        if (!active) return;
        setIsCheckingSession(false);
        if (isPopup) {
          window.opener.postMessage({ type: "jobbridge-oauth-error", message: error.message }, window.location.origin);
          window.close();
        } else {
          setAuthNotice(`Sign-in session check failed: ${error.message}`);
        }
      });

    return () => {
      active = false;
      window.removeEventListener("message", handlePopupMessage);
      subscription.unsubscribe();
      closeAuthPopup();
    };
  }, [navigate]);

  const handleProviderSignIn = async (provider) => {
    if (!isSupabaseConfigured) {
      setAuthNotice("Supabase sign-in is not configured. Set the VITE_SUPABASE_* variables and restart the frontend.");
      return;
    }

    const popup = window.open("about:blank", "jobbridge-oauth", "popup,width=520,height=680,resizable,scrollbars");
    if (!popup) {
      setAuthNotice("Your browser blocked the sign-in popup. Allow popups for this site, then try again.");
      return;
    }

    authPopupRef.current = popup;
    popupWatchRef.current = window.setTimeout(watchAuthPopup, 500);
    setPendingProvider(provider.id);
    setAuthNotice("");
    try {
      const authorizationUrl = await signInWithProvider(provider.id);
      if (popup.closed) {
        closeAuthPopup();
        setPendingProvider("");
        setAuthNotice("The sign-in popup was closed before authentication completed.");
        return;
      }
      popup.location.href = authorizationUrl;
      popup.focus();
    } catch (error) {
      closeAuthPopup();
      setAuthNotice(`${provider.name} sign-in could not be started: ${error.message}`);
      setPendingProvider("");
    }
  };

  if (isCheckingSession) {
    return <main className="login-shell"><p className="api-message" role="status">Checking your sign-in...</p></main>;
  }

  if (hasSession) {
    return (
      <main className="login-shell">
        <section className="login-card" aria-labelledby="already-signed-in-title">
          <p className="eyebrow-small">ACCOUNT ACTIVE</p>
          <h1 id="already-signed-in-title">You're already signed in</h1>
          <p className="login-copy">{authNotice || "Your JobBridge account is active."}</p>
          <Link className="button button-primary dashboard-button" to="/dashboard">Open dashboard</Link>
          <SignOutButton className="button button-secondary dashboard-button" />
        </section>
      </main>
    );
  }

  return (
    <main className="login-shell">
      <div className="login-layout">
        <aside className="login-story" aria-label="JobBridge account benefits">
          <Link className="login-brand login-brand-story" to="/" aria-label="JobBridge home"><img src="/logo.png" alt="JobBridge" /></Link>
          <p className="eyebrow-small">YOUR JOB SEARCH, ORGANIZED</p>
          <h2>Keep promising opportunities close.</h2>
          <ul>
            <li>Save roles for later</li>
            <li>Return to relevant listings quickly</li>
            <li>Open one focused employer dashboard</li>
          </ul>
        </aside>
        <section className="login-card" aria-labelledby="login-title">
        <Link className="login-brand" to="/" aria-label="JobBridge home"><img src="/logo.png" alt="JobBridge" /></Link>
        <p className="eyebrow-small">WELCOME BACK</p>
        <h1 id="login-title">Log in to JobBridge</h1>
        <p className="login-copy">Save opportunities and manage your job search.</p>
        <div className="social-login-options">
          {providers.map((provider) => (
            <button
              className="social-login-button"
              key={provider.name}
              type="button"
              disabled={Boolean(pendingProvider) || isSubmitting}
              onClick={() => handleProviderSignIn(provider)}
            >
              <span className="social-login-provider-mark" aria-hidden="true">{provider.name.slice(0, 1)}</span>
              <span>{pendingProvider === provider.id ? "Opening sign-in..." : `Continue with ${provider.name}`}</span>
            </button>
          ))}
        </div>
        <div className="login-divider"><span>Or continue with email</span></div>
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (!isSupabaseConfigured) {
            setAuthNotice("Supabase sign-in is not configured. Set the VITE_SUPABASE_* variables and restart the frontend.");
            return;
          }
          setIsSubmitting(true);
          setAuthNotice("");
          try {
            const signedInUser = await signInWithEmail(
              event.currentTarget.elements.namedItem("email").value,
              event.currentTarget.elements.namedItem("password").value,
            );
            setHasSession(true);
            try {
              const user = await getCurrentProfile();
              navigate(dashboardPathForRole(user.role), { replace: true });
            } catch (error) {
              setAuthNotice(`Signed in as ${signedInUser.email}, but the API access check failed: ${error.message}`);
            }
          } catch (error) {
            setAuthNotice(`Supabase sign-in failed: ${error.message}`);
          } finally {
            setIsSubmitting(false);
          }
        }}>
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
          <label htmlFor="login-password">Password</label>
          <input id="login-password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required />
          <div className="login-options">
            <button
              type="button"
              onClick={async () => {
                const email = document.getElementById("login-email")?.value?.trim();
                if (!email) {
                  setAuthNotice("Enter your email address before requesting password recovery.");
                  return;
                }
                try {
                  await sendPasswordReset(email);
                  setAuthNotice("Password recovery instructions were sent if the account exists.");
                } catch (error) {
                  setAuthNotice(`Password recovery failed: ${error.message}`);
                }
              }}
            >
              Forgot password?
            </button>
          </div>
          <button className="button button-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Continue with Email"}
          </button>
        </form>
        {authNotice && <p className="login-notice" role="status">{authNotice}</p>}
        <p className="login-signup">Accounts are created by invitation through JobBridge administrators.</p>
        </section>
      </div>
    </main>
  );
}

function SavedPage({ jobs, loading, jobsError }) {
  const [savedSlugs, setSavedSlugs] = useState(getSavedJobs);
  useEffect(() => {
    const syncSavedJobs = () => setSavedSlugs(getSavedJobs());
    window.addEventListener("jobbridge-saved-change", syncSavedJobs);
    return () => window.removeEventListener("jobbridge-saved-change", syncSavedJobs);
  }, []);

  const savedJobs = jobs.filter((job) => savedSlugs.includes(job.slug));

  return (
    <main className="saved-shell">
      <div className="saved-heading">
        <p className="eyebrow-small">YOUR SHORTLIST</p>
        <h1>Saved jobs</h1>
        <p>{savedJobs.length} saved {savedJobs.length === 1 ? "opportunity" : "opportunities"}</p>
      </div>
      {loading ? (
        <p className="api-message" role="status">Loading saved opportunities...</p>
      ) : jobsError ? (
        <p className="api-message" role="alert">Could not load saved opportunities: {jobsError}</p>
      ) : savedJobs.length ? (
        <div className="saved-grid">
          {savedJobs.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
      ) : (
        <div className="empty-state">
          <MenuIcon name="bookmark" className="empty-icon" />
          <h3>No saved jobs yet</h3>
          <p>Use the bookmark on an opportunity to keep it here for later.</p>
          <Link className="button button-primary" to="/">Browse jobs</Link>
        </div>
      )}
    </main>
  );
}

const emptyJobForm = {
  title: "",
  organization: "",
  location: "",
  location_type: "Kigali",
  country_code: "",
  city: "",
  duty_station: "",
  contract_type: "",
  employment_schedule: "Full-time",
  category: "",
  job_function_primary: "",
  job_functions_secondary: [],
  sectors: [],
  seniority_level: "",
  experience_min_years: null,
  work_arrangement: "Not specified",
  remote_eligibility: null,
  organisation_type: "",
  education_requirements: "",
  languages: [],
  skills: [],
  salary_min: null,
  salary_max: null,
  currency: "",
  summary: "",
  description: "",
  image_url: "",
  official_apply_url: "",
  source_name: "Employer submission",
  source_url: "",
  deadline_at: "",
  responsibilities: "",
  qualifications: "",
  status: "draft",
};

function jobToForm(job) {
  return {
    ...emptyJobForm,
    ...job,
    deadline_at: job.deadline_at ? job.deadline_at.slice(0, 10) : "",
    responsibilities: Array.isArray(job.responsibilities) ? job.responsibilities.join("\n") : "",
    qualifications: Array.isArray(job.qualifications) ? job.qualifications.join("\n") : "",
    job_functions_secondary: Array.isArray(job.job_functions_secondary) ? job.job_functions_secondary : [],
    sectors: Array.isArray(job.sectors) ? job.sectors : [],
    skills: Array.isArray(job.skills) ? job.skills : [],
    languages: Array.isArray(job.languages) ? job.languages : [],
  };
}

function CandidateDashboard({ user, jobs, jobsLoading, jobsError }) {
  const [savedSlugs, setSavedSlugs] = useState(getSavedJobs);
  useEffect(() => {
    const syncSavedJobs = () => setSavedSlugs(getSavedJobs());
    window.addEventListener("jobbridge-saved-change", syncSavedJobs);
    return () => window.removeEventListener("jobbridge-saved-change", syncSavedJobs);
  }, []);

  const savedJobs = jobs.filter((job) => savedSlugs.includes(job.slug));
  return (
    <main className="dashboard-shell">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow-small">CANDIDATE DASHBOARD</p>
          <h1>Welcome to JobBridge</h1>
          <p className="dashboard-copy">Your account and saved opportunities in one place.</p>
        </div>
      </div>
      <section className="dashboard-stats" aria-label="Dashboard overview">
        <article className="dashboard-stat"><span>Saved opportunities</span><strong>{savedSlugs.length}</strong><Link to="/saved">View saved jobs</Link></article>
        <article className="dashboard-stat"><span>Openings loaded</span><strong>{jobsLoading ? "..." : jobs.length}</strong><Link to="/jobs">Browse opportunities</Link></article>
        <article className="dashboard-stat"><span>Account type</span><strong>Candidate</strong><span className="dashboard-stat-detail">{user.email}</span></article>
      </section>
      <section className="dashboard-panel" aria-labelledby="candidate-saved-title">
        <div className="dashboard-list-heading">
          <h2 id="candidate-saved-title">Saved opportunities</h2>
          <Link className="text-link" to="/saved">Manage saved jobs</Link>
        </div>
        {jobsLoading ? (
          <p className="api-message" role="status">Loading saved opportunities...</p>
        ) : jobsError ? (
          <p className="api-message" role="alert">Could not load saved opportunities: {jobsError}</p>
        ) : savedJobs.length ? (
          <div className="saved-grid">
            {savedJobs.slice(0, 4).map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        ) : (
          <div className="empty-state dashboard-empty">
            <h3>No saved opportunities yet</h3>
            <p>Save an opening to keep it handy here.</p>
            <Link className="button button-primary dashboard-button" to="/jobs">Browse jobs</Link>
          </div>
        )}
      </section>
    </main>
  );
}

function DashboardPage({ jobs = [], jobsLoading = false, jobsError = "", requiredRole }) {
  const [user, setUser] = useState(null);
  const [managedJobs, setManagedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [form, setForm] = useState(emptyJobForm);
  const [editingSlug, setEditingSlug] = useState("");
  const actionLockRef = useRef(false);
  const csvInputRef = useRef(null);
  const [activeAction, setActiveAction] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [managedSearch, setManagedSearch] = useState("");
  const [managedStatus, setManagedStatus] = useState("all");
  const isAdmin = user?.role === "admin";
  const isBusy = Boolean(activeAction);

  const beginAction = (action) => {
    if (actionLockRef.current) return false;
    actionLockRef.current = true;
    setActiveAction(action);
    return true;
  };
  const endAction = () => {
    actionLockRef.current = false;
    setActiveAction("");
  };

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        if (!isSupabaseConfigured) {
          throw new Error("Supabase sign-in is not configured for this application.");
        }
        const currentUser = await getCurrentProfile();
        if (!active) return;
        setUser(currentUser);
        if (currentUser.role === "admin" || currentUser.role === "employer") {
          const jobs = await getManagedJobs();
          if (active) setManagedJobs(jobs);
        }
      } catch (error) {
        if (active) setDashboardError(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const updateForm = (event) => {
    const { name, value } = event.target;
    if (name === "sectors" || name === "skills") {
      setForm((current) => ({
        ...current,
        [name]: value.split(",").map((s) => s.trim()).filter(Boolean),
      }));
    } else if (name === "experience_min_years" || name === "salary_min" || name === "salary_max") {
      setForm((current) => ({ ...current, [name]: value === "" ? null : Number(value) }));
    } else {
      setForm((current) => ({ ...current, [name]: value }));
    }
  };

  const resetForm = () => {
    setForm(emptyJobForm);
    setEditingSlug("");
    setFormError("");
    setNotice("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!beginAction("save")) return;
    setFormError("");
    setDashboardError("");
    setNotice("");

    try {
      const payload = {
        title: form.title,
        organization: form.organization,
        location: form.location,
        location_type: form.location_type,
        contract_type: form.contract_type,
        employment_schedule: form.employment_schedule,
        category: form.category,
        summary: form.summary,
        description: form.description,
        image_url: (form.image_url || "").trim() || null,
        official_apply_url: form.official_apply_url,
        source_name: (form.source_name || "").trim() || "Employer submission",
        source_url: (form.source_url || "").trim() || null,
        deadline_at: form.deadline_at || null,
        responsibilities: (form.responsibilities || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        qualifications: (form.qualifications || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        sectors: form.sectors || [],
        experience_min_years: form.experience_min_years,
        skills: form.skills || [],
        salary_min: form.salary_min,
        salary_max: form.salary_max,
        ...(form.job_function_primary ? { job_function_primary: form.job_function_primary } : {}),
        ...(form.seniority_level ? { seniority_level: form.seniority_level } : {}),
        ...(form.work_arrangement ? { work_arrangement: form.work_arrangement } : {}),
        ...(form.organisation_type ? { organisation_type: form.organisation_type } : {}),
        ...(form.country_code?.trim() ? { country_code: form.country_code.trim() } : {}),
        ...(form.city?.trim() ? { city: form.city.trim() } : {}),
        ...(form.duty_station?.trim() ? { duty_station: form.duty_station.trim() } : {}),
        ...(form.currency?.trim() ? { currency: form.currency.trim() } : {}),
        ...(isAdmin ? { status: form.status } : {}),
      };
      const { job } = editingSlug
        ? await updateJob(editingSlug, payload)
        : await createJob(payload);
      setManagedJobs((current) => editingSlug
        ? current.map((item) => item.slug === job.slug ? job : item)
        : [job, ...current]);
      setNotice(editingSlug ? "Job listing updated." : "Job listing created.");
      setForm(emptyJobForm);
      setEditingSlug("");
    } catch (error) {
      setFormError(error.message);
    } finally {
      endAction();
    }
  };

  const handleDelete = async (job) => {
    if (actionLockRef.current || !window.confirm(`Delete "${job.title}"? This cannot be undone.`)) return;
    if (!beginAction(`delete:${job.slug}`)) return;
    setNotice("");
    setDashboardError("");
    setFormError("");
    try {
      await deleteJob(job.slug);
      setManagedJobs((current) => current.filter((item) => item.slug !== job.slug));
      if (editingSlug === job.slug) resetForm();
      setNotice("Job listing deleted.");
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      endAction();
    }
  };

  const handleFetchWeWorkRemotelyNow = async () => {
    if (!beginAction("fetch-wwr")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");

    try {
      const result = await fetchWeWorkRemotelyJobsNow();
      const status = result.results
        .map((source) => `${source.source}: found ${source.found}, new ${source.new}, failed ${source.failed}`)
        .join(" | ");
      setManagedJobs(await getManagedJobs());
      setNotice(`We Work Remotely import complete. ${status}`);
      const failures = result.results
        .filter((source) => source.failed > 0)
        .map((source) => `${source.source}: ${source.error || `${source.failed} listing(s) failed`}`);
      if (failures.length) setDashboardError(failures.join(" | "));
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      endAction();
    }
  };

  const handleFetchRwandaSourcesNow = async () => {
    if (!beginAction("rwanda-sources")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");

    try {
      const result = await fetchRwandaSourcesNow();
      const status = result.results
        .map((source) => `${source.source}: found ${source.found}, new ${source.new}, failed ${source.failed}`)
        .join(" | ");
      setManagedJobs(await getManagedJobs());
      setNotice(`Rwanda source import complete. ${status}`);
      const failures = result.results
        .filter((source) => source.failed > 0)
        .map((source) => `${source.source}: ${source.error || `${source.failed} listing(s) failed`}`);
      const unavailable = result.unavailable
        .map((source) => `${source.source}: ${source.reason}`);
      const issues = [...unavailable, ...failures];
      if (issues.length) setDashboardError(issues.join(" | "));
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      endAction();
    }
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !beginAction("import-csv")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");

    try {
      const result = await importJobsFromCsv(await file.text());
      setManagedJobs(await getManagedJobs());
      setNotice(`CSV import complete: ${result.imported} imported, ${result.updated} existing listings updated for review, ${result.failed} failed.`);
      const failures = result.results
        .filter((row) => !row.imported && !row.updated)
        .map((row) => `Row ${row.row}: ${row.error}`);
      if (failures.length) setDashboardError(failures.join(" | "));
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      endAction();
    }
  };

  const handlePublishAllDrafts = async () => {
    if (actionLockRef.current) return;
    if (!window.confirm("Publish all approved, verified, unexpired draft listings with valid HTTPS application links?")) return;

    if (!beginAction("publish")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");
    try {
      const result = await publishAllDraftJobsNow();
      setManagedJobs(await getManagedJobs());
      setNotice(result.published
        ? `${result.published} approved draft listing${result.published === 1 ? "" : "s"} published to the database.`
        : "No approved, verified draft listings are currently eligible for publication.");
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      endAction();
    }
  };

  if (loading) {
    return <main className="dashboard-shell"><p className="api-message" role="status">Loading your dashboard...</p></main>;
  }
  if (dashboardError && !user) {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow-small">ACCOUNT REQUIRED</p>
        <h1>Sign in to continue</h1>
        <p className="dashboard-copy">{dashboardError}</p>
        <Link className="button button-primary dashboard-button" to="/login">Go to sign in</Link>
      </main>
    );
  }
  if (requiredRole && user?.role !== requiredRole) {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow-small">ROLE-BASED ACCESS</p>
        <h1>Dashboard access unavailable</h1>
        <p className="dashboard-copy">This page is restricted to {requiredRole} accounts. Your current role is {user?.role || "not assigned"}.</p>
        <Link className="text-link" to="/dashboard">Go to your dashboard</Link>
      </main>
    );
  }
  if (user?.role === "candidate") {
    return <CandidateDashboard user={user} jobs={jobs} jobsLoading={jobsLoading} jobsError={jobsError} />;
  }
  if (!user || !["admin", "employer"].includes(user.role)) {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow-small">ROLE-BASED ACCESS</p>
        <h1>Dashboard access unavailable</h1>
        <p className="dashboard-copy">This dashboard is for approved employers and administrators. Your current role is {user?.role || "not assigned"}.</p>
        <Link className="text-link" to="/">Browse opportunities</Link>
      </main>
    );
  }

  const canEditJob = (job) => isAdmin || job.status === "draft";
  const filteredManagedJobs = managedJobs.filter((job) => {
    const matchesStatus = managedStatus === "all" || job.status === managedStatus;
    const search = managedSearch.trim().toLowerCase();
    const matchesSearch = !search ||
      [job.title, job.organization, job.location, job.source_name]
        .some((value) => typeof value === "string" && value.toLowerCase().includes(search));
    return matchesStatus && matchesSearch;
  });
  const jobStats = [
    { label: "Listings shown", value: managedJobs.length },
    { label: "Active", value: managedJobs.filter((job) => job.status === "active").length },
    { label: "Drafts", value: managedJobs.filter((job) => job.status === "draft").length },
    { label: "Closed", value: managedJobs.filter((job) => job.status === "closed").length },
  ];
  return (
    <main className="dashboard-shell">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow-small">{isAdmin ? "ADMINISTRATION" : "EMPLOYER PORTAL"}</p>
          <h1>{isAdmin ? "Job management" : "Your job listings"}</h1>
          <p className="dashboard-copy">Signed in as {user.email} | {user.role}</p>
        </div>
        {isAdmin && (
          <div className="dashboard-ingest-actions">
            <input
              ref={csvInputRef}
              className="visually-hidden"
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose a jobs CSV file"
              onChange={handleImportCsv}
              disabled={isBusy}
            />
            <button className="button button-primary dashboard-button" type="button" onClick={handleFetchWeWorkRemotelyNow} disabled={isBusy}>
              <MenuIcon name={activeAction === "fetch-wwr" ? "loader" : "refresh"} className={activeAction === "fetch-wwr" ? "is-spinning" : ""} />
              {activeAction === "fetch-wwr" ? "Importing We Work Remotely jobs..." : "Import We Work Remotely jobs"}
            </button>
            <button className="button button-secondary dashboard-button" type="button" onClick={handleFetchRwandaSourcesNow} disabled={isBusy}>
              <MenuIcon name={activeAction === "rwanda-sources" ? "loader" : "refresh"} className={activeAction === "rwanda-sources" ? "is-spinning" : ""} />
              {activeAction === "rwanda-sources" ? "Importing Rwanda jobs..." : "Import Rwanda jobs"}
            </button>
            <button className="button button-secondary dashboard-button" type="button" onClick={() => csvInputRef.current?.click()} disabled={isBusy}>
              <MenuIcon name={activeAction === "import-csv" ? "loader" : "download"} className={activeAction === "import-csv" ? "is-spinning" : ""} />
              {activeAction === "import-csv" ? "Importing CSV jobs..." : "Import jobs from CSV"}
            </button>
            <button className="button button-secondary dashboard-button" type="button" onClick={handlePublishAllDrafts} disabled={isBusy}>
              <MenuIcon name={activeAction === "publish" ? "loader" : "send"} className={activeAction === "publish" ? "is-spinning" : ""} />
              {activeAction === "publish" ? "Publishing approved jobs..." : "Publish all approved jobs"}
            </button>
            <p className="dashboard-ingest-help">CSV columns: title, company or organization, location, application_url; description is optional (use “description” or “Job Description”). Imports are saved as drafts; up to 100 jobs per file.</p>
          </div>
        )}
      </div>
      {dashboardError && <p className="dashboard-message dashboard-message-error" role="alert"><MenuIcon name="alert-circle" className="message-icon" />{dashboardError}</p>}
      {notice && <p className="dashboard-message" role="status"><MenuIcon name="check-circle" className="message-icon" />{notice}</p>}

      {isAdmin && (
        <section className="dashboard-stats" aria-label="Job listing overview">
          {jobStats.map((stat) => <article className="dashboard-stat" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></article>)}
        </section>
      )}

      <section className="dashboard-panel" aria-labelledby="job-form-title">
        <h2 id="job-form-title">{editingSlug ? "Edit job listing" : "Create a job listing"}</h2>
        <form className="dashboard-form" onSubmit={handleSave}>
          <label>Job title<input name="title" value={form.title} onChange={updateForm} maxLength="180" required /></label>
          <label>Organization<input name="organization" value={form.organization} onChange={updateForm} maxLength="180" required /></label>
          <label>Location<input name="location" value={form.location} onChange={updateForm} maxLength="180" required /></label>
          <label>Location type<input name="location_type" value={form.location_type} onChange={updateForm} maxLength="100" required /></label>
          <label>Contract type<input name="contract_type" value={form.contract_type} onChange={updateForm} maxLength="100" required /></label>
          <label>Category<input name="category" value={form.category} onChange={updateForm} maxLength="120" required /></label>
          <label>Application URL<input name="official_apply_url" type="url" value={form.official_apply_url} onChange={updateForm} required /></label>
          <label>Application deadline<input name="deadline_at" type="date" value={form.deadline_at} onChange={updateForm} /></label>
          <label>Source name<input name="source_name" value={form.source_name} onChange={updateForm} maxLength="180" /></label>
          <label>Source URL<input name="source_url" type="url" value={form.source_url || ""} onChange={updateForm} /></label>
          <label className="dashboard-form-wide">Summary<textarea name="summary" value={form.summary} onChange={updateForm} maxLength="5000" rows="4" required /></label>
          <label className="dashboard-form-wide">Full job description<textarea name="description" value={form.description || ""} onChange={updateForm} maxLength="20000" rows="8" /></label>
          <label className="dashboard-form-wide">Image URL<input name="image_url" type="url" value={form.image_url || ""} onChange={updateForm} placeholder="https://..." /></label>
          <label>Responsibilities<textarea name="responsibilities" value={form.responsibilities} onChange={updateForm} rows="4" placeholder="One item per line" /></label>
          <label>Qualifications<textarea name="qualifications" value={form.qualifications} onChange={updateForm} rows="4" placeholder="One item per line" /></label>

          <label className="dashboard-form-wide classification-heading">
            <strong className="form-section-label">Classification</strong>
          </label>
          <label>Job function (primary)<select name="job_function_primary" value={form.job_function_primary || ""} onChange={updateForm}><option value="">Not specified</option>{JOB_FUNCTIONS.map((fn) => <option key={fn} value={fn}>{fn}</option>)}</select></label>
          <label>Sectors (comma-separated)<input name="sectors" type="text" value={(form.sectors || []).join(", ")} onChange={updateForm} placeholder="e.g. Health & Nutrition, Education" /></label>
          <label>Seniority level<select name="seniority_level" value={form.seniority_level || ""} onChange={updateForm}><option value="">Not specified</option>{SENIORITY_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
          <label>Work arrangement<select name="work_arrangement" value={form.work_arrangement || ""} onChange={updateForm}><option value="">Not specified</option>{WORK_ARRANGEMENTS.map((arr) => <option key={arr} value={arr}>{arr}</option>)}</select></label>
          <label>Organisation type<select name="organisation_type" value={form.organisation_type || ""} onChange={updateForm}><option value="">Not specified</option>{ORGANISATION_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
          <label>Country code<input name="country_code" value={form.country_code || ""} onChange={updateForm} maxLength="10" placeholder="e.g. RW" /></label>
          <label>City<input name="city" value={form.city || ""} onChange={updateForm} maxLength="180" /></label>
          <label>Minimum experience (years)<input name="experience_min_years" type="number" value={form.experience_min_years ?? ""} onChange={updateForm} min="0" max="50" /></label>
          <label>Skills (comma-separated)<input name="skills" type="text" value={(form.skills || []).join(", ")} onChange={updateForm} placeholder="e.g. Python, project management" /></label>
          <label>Salary min<input name="salary_min" type="number" value={form.salary_min ?? ""} onChange={updateForm} min="0" step="0.01" /></label>
          <label>Salary max<input name="salary_max" type="number" value={form.salary_max ?? ""} onChange={updateForm} min="0" step="0.01" /></label>
          <label>Currency<input name="currency" value={form.currency || ""} onChange={updateForm} maxLength="10" placeholder="e.g. USD" /></label>
          {isAdmin && (
            <label>Status
              <select name="status" value={form.status} onChange={updateForm}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="closed">Closed</option>
              </select>
            </label>
          )}
          {formError && <p className="dashboard-message dashboard-message-error dashboard-form-wide" role="alert"><MenuIcon name="alert-circle" className="message-icon" />{formError}</p>}
          <div className="dashboard-form-actions dashboard-form-wide">
            <button className="button button-primary dashboard-button" type="submit" disabled={isBusy}>
              <MenuIcon name={activeAction === "save" ? "loader" : "save"} className={activeAction === "save" ? "is-spinning" : ""} />
              {activeAction === "save" ? "Saving listing..." : editingSlug ? "Update job listing" : "Save job listing"}
            </button>
            {editingSlug && <button className="button button-secondary dashboard-button" type="button" onClick={resetForm} disabled={isBusy}><MenuIcon name="close" />Cancel editing</button>}
          </div>
        </form>
      </section>

      <section className="dashboard-panel" aria-labelledby="managed-jobs-title">
        <div className="dashboard-list-heading">
          <h2 id="managed-jobs-title">{isAdmin ? "All job listings" : "Your submissions"}</h2>
          <span>{filteredManagedJobs.length} of {managedJobs.length} shown</span>
        </div>
        <div className="managed-toolbar" aria-label="Filter managed listings">
          <label className="managed-search">
            <MenuIcon name="search" />
            <input
              type="search"
              value={managedSearch}
              onChange={(event) => setManagedSearch(event.target.value)}
              placeholder="Search listings"
              aria-label="Search managed listings"
            />
          </label>
          <div className="managed-status-tabs" role="group" aria-label="Listing status">
            {["all", "active", "draft", "closed"].map((status) => (
              <button
                type="button"
                key={status}
                className={managedStatus === status ? "managed-status-active" : ""}
                aria-pressed={managedStatus === status}
                onClick={() => setManagedStatus(status)}
              >
                {status === "all" ? "All" : status}
              </button>
            ))}
          </div>
        </div>
        {filteredManagedJobs.length ? (
          <div className="dashboard-job-list">
            {filteredManagedJobs.map((job) => (
              <article className="dashboard-job" key={job.id}>
                <div>
                  <h3>{job.title}</h3>
                  <p>{job.organization} | {job.location}</p>
                </div>
                <span className={`dashboard-status dashboard-status-${job.status}`}>{job.status}</span>
                <div className="dashboard-job-actions">
                  {canEditJob(job) && <button className="text-link dashboard-row-action" type="button" disabled={isBusy} onClick={() => {
                    setForm(jobToForm(job));
                    setEditingSlug(job.slug);
                    setFormError("");
                    setNotice("");
                  }}><MenuIcon name="pencil" />Edit</button>}
                  {canEditJob(job) && <button className="text-link dashboard-row-action dashboard-delete" type="button" disabled={isBusy} aria-label={`Delete job listing: ${job.title}`} onClick={() => handleDelete(job)}>
                    <MenuIcon name={activeAction === `delete:${job.slug}` ? "loader" : "trash"} className={activeAction === `delete:${job.slug}` ? "is-spinning" : ""} />
                    {activeAction === `delete:${job.slug}` ? "Deleting..." : "Delete listing"}
                  </button>}
                  {!canEditJob(job) && <span className="dashboard-readonly">Only draft listings can be changed.</span>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state dashboard-empty">
            <h3>{managedJobs.length ? "No listings match" : "No listings yet"}</h3>
            <p>{managedJobs.length ? "Try another status or search term." : "Create your first listing using the form above."}</p>
          </div>
        )}
      </section>
    </main>
  );
}

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("jobbridge-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("jobbridge-theme", theme);
    } catch (error) {
      console.warn("Unable to save the theme preference.", error);
    }
  }, [theme]);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let receivedAuthEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      receivedAuthEvent = true;
      setIsLoggedIn(Boolean(session));
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active && !receivedAuthEvent) setIsLoggedIn(Boolean(data.session));
      })
      .catch((error) => {
        if (active) console.error("Unable to read the Supabase session for navigation.", error);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    getJobs()
      .then((result) => {
        if (active) setJobs(result);
      })
      .catch((error) => {
        if (active) setJobsError(error.message);
      })
      .finally(() => {
        if (active) setJobsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className={`app-shell ${sidebarCollapsed ? "app-shell-collapsed" : ""}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        isLoggedIn={isLoggedIn}
      />
      <div className="app-content">
        <Header
          onToggleNavigation={() => setMobileSidebarOpen((open) => !open)}
          navigationOpen={mobileSidebarOpen}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          isLoggedIn={isLoggedIn}
        />
        <Routes>
          <Route path="/" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/internships" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} menuMode="internships" />} />
          <Route path="/graduate-jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} menuMode="graduate" />} />
          <Route path="/jobs/:slug" element={<JobDetailPage jobs={jobs} />} />
          <Route path="/saved" element={<SavedPage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/dashboard" element={<DashboardPage jobs={jobs} jobsLoading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/admin/dashboard" element={<DashboardPage requiredRole="admin" />} />
          <Route path="/employer/dashboard" element={<DashboardPage requiredRole="employer" />} />
          <Route path="/sources" element={<SourcesPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<main className="not-found"><h1>Page not found</h1><Link className="button button-primary" to="/">Back to jobs</Link></main>} />
        </Routes>
      </div>
    </div>
  );
}
