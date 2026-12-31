import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { approveManagedJob, createJob, deleteJob, enhanceJobsCsv, generateRwandaCsvFromFeeds, getJob, getJobs, getManagedJobs, importJobsFromCsv, importJobsFromXml, publishAllDraftJobsNow, publishManagedJob, updateJob } from "./lib/api.js";
import { getCurrentProfile, isSupabaseConfigured, sendPasswordReset, signInWithEmail, signInWithProvider, signOut, supabase } from "./lib/supabase.js";
import {
  JOB_FUNCTIONS, SECTORS, SENIORITY_LEVELS, CONTRACT_TYPES, WORK_ARRANGEMENTS,
  ORGANISATION_TYPES, DATE_POSTED_OPTIONS, CLOSING_DATE_OPTIONS,
  EXPERIENCE_RANGE_OPTIONS,
} from "./lib/taxonomy.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import Footer from "./components/Footer.jsx";
import FilterPanel from "./components/FilterPanel.jsx";
import BridgeLoader from "./components/BridgeLoader.jsx";
import LoadProgress, { BridgeMark, LoadingButton } from "./components/LoadProgress.jsx";
import MapPage from "./components/MapPage.jsx";
import MenuIcon from "./components/MenuIcon.jsx";
import JobCard, { ApplyLink, OrganizationImage } from "./components/JobCard.jsx";
import { JobCardSkeleton } from "./components/Skeleton.jsx";
import { deadlineLabel, formatDate, getOrganizationName, getSavedJobs, isExpired, saveJob } from "./lib/job-utils.js";

const allowUnauthenticatedAdmin =
  import.meta.env.VITE_ALLOW_UNAUTHENTICATED_ADMIN === "true";

const RSS_SOURCE_NAMES = ["ReliefWeb", "Impactpool", "Devex", "Unstop"];
const JOB_INDEX_ROUTES = new Set(["/", "/jobs", "/map", "/internships", "/graduate-jobs", "/saved"]);
const RWANDA_PROVINCE_TERMS = {
  "Eastern Province": ["eastern province", "rwamagana", "nyagatare", "kayonza", "ngoma", "kirehe", "bugesera", "gatsibo"],
  "Northern Province": ["northern province", "musanze", "gicumbi", "gakenke", "burera", "rulindo"],
  "Southern Province": ["southern province", "huye", "nyanza", "nyamagabe", "nyaruguru", "gisagara", "kamonyi", "ruhango", "muhanga"],
  "Western Province": ["western province", "rubavu", "rusizi", "karongi", "nyamasheke", "rutsiro", "ngororero", "nyabihu"],
  "Kigali": ["kigali", "gasabo", "kicukiro", "nyarugenge"],
};

function summarizeCsvRowErrors(results) {
  const groupedErrors = new Map();
  for (const result of results) {
    if (result.fileError || result.imported || result.updated || !result.error) continue;
    const key = JSON.stringify([result.fileName || "", result.error]);
    const rows = groupedErrors.get(key) || [];
    rows.push(result.row);
    groupedErrors.set(key, rows);
  }

  return [...groupedErrors.entries()].map(([key, rows]) => {
    const [fileName, error] = JSON.parse(key);
    const ranges = [];
    let start = rows[0];
    let end = rows[0];
    for (const row of rows.slice(1)) {
      if (row === end + 1) {
        end = row;
      } else {
        ranges.push(start === end ? `${start}` : `${start}-${end}`);
        start = row;
        end = row;
      }
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    return `${fileName ? `${fileName}: ` : ""}${rows.length} row${rows.length === 1 ? "" : "s"} need attention (CSV row${rows.length === 1 ? "" : "s"} ${ranges.join(", ")}): ${error}`;
  }).join(" | ");
}

function summarizeCsvReview(results) {
  const groupedReasons = new Map();
  for (const result of results) {
    if (result.fileError) continue;
    if (!result.reviewRequired) continue;
    for (const reason of result.reviewReasons || []) {
      const key = JSON.stringify([result.fileName || "", reason]);
      const rows = groupedReasons.get(key) || [];
      rows.push(result.row);
      groupedReasons.set(key, rows);
    }
  }

  return [...groupedReasons.entries()].map(([key, rows]) => {
    const [fileName, reason] = JSON.parse(key);
    const rowList = rows.slice(0, 8).join(", ");
    const suffix = rows.length > 8 ? `, and ${rows.length - 8} more` : "";
    return `${fileName ? `${fileName}: ` : ""}${reason} (CSV row${rows.length === 1 ? "" : "s"} ${rowList}${suffix})`;
  }).join("; ");
}

function summarizeCsvEligibility(results) {
  const groupedEvidence = new Map();
  for (const result of results) {
    if (result.fileError) continue;
    if ((!result.imported && !result.updated) || !result.eligibilityReason) continue;
    const key = JSON.stringify([result.fileName || "", result.eligibilityReason]);
    const rows = groupedEvidence.get(key) || [];
    rows.push(result.row);
    groupedEvidence.set(key, rows);
  }

  return [...groupedEvidence.entries()].map(([key, rows]) => {
    const [fileName, reason] = JSON.parse(key);
    const rowList = rows.slice(0, 8).join(", ");
    const suffix = rows.length > 8 ? `, and ${rows.length - 8} more` : "";
    return `${fileName ? `${fileName}: ` : ""}${rows.length} row${rows.length === 1 ? "" : "s"} matched: ${reason} (CSV row${rows.length === 1 ? "" : "s"} ${rowList}${suffix})`;
  }).join("; ");
}

function SignOutButton({ className, onMobileClose }) {
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setSignOutError("");
    setIsSigningOut(true);
    try {
      await signOut();
      onMobileClose?.();
      navigate("/", { replace: true });
    } catch (error) {
      setSignOutError(error.message);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <LoadingButton className={className} type="button" onClick={handleSignOut} busy={isSigningOut} busyLabel="Signing out…">
        <><MenuIcon name="logout" /><span className="sidebar-label">Log out</span></>
      </LoadingButton>
      {signOutError && <p className="signout-error" role="alert">{signOutError} <button className="text-link" type="button" onClick={handleSignOut}>Retry</button></p>}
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
            <img className="sidebar-logo-full" src="/favicon.png" alt="" />
            <span className="sidebar-wordmark"><span>Job</span><strong>Bridge</strong></span>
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
          <NavLink to="/jobs" title="Jobs" onClick={onMobileClose}><MenuIcon name="jobs" /><span className="sidebar-label">Jobs</span></NavLink><NavLink to="/map" title="Map" onClick={onMobileClose}><MenuIcon name="map-pin" /><span className="sidebar-label">Map</span></NavLink>
          <NavLink to="/graduate-jobs" title="Graduate Jobs" onClick={onMobileClose}><MenuIcon name="graduate" /><span className="sidebar-label">Graduate Jobs</span></NavLink>
          <NavLink to="/saved" title="Saved Jobs" onClick={onMobileClose}><MenuIcon name="saved" /><span className="sidebar-label">Saved Jobs</span></NavLink>
          <NavLink to="/dashboard" title="Dashboard" onClick={onMobileClose}><MenuIcon name="dashboard" /><span className="sidebar-label">Dashboard</span></NavLink>
          <NavLink to="/sources" title="About" onClick={onMobileClose}><MenuIcon name="sources" /><span className="sidebar-label">About</span></NavLink>
        </nav>
        <div className="sidebar-promo">
          <div className="sidebar-label"><strong>Rwanda job listings</strong><p>Rwanda-based roles and remote jobs open to Rwanda applicants.</p></div>
        </div>
        {isLoggedIn
          ? <SignOutButton className="sidebar-login-link sidebar-signout" onMobileClose={onMobileClose} />
          : <Link className="sidebar-login-link" to="/login" onClick={onMobileClose}><MenuIcon name="login" /><span className="sidebar-label">Log in</span></Link>}
      </aside>
    </>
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
            Browse all <span aria-hidden="true">?</span>
          </button>
        )}
      </div>
      <div className="job-collection-grid">
        {jobs.slice(0, 3).map((job) => <JobCard key={job.id} job={job} />)}
      </div>
    </section>
  );
}

function HomePage({ jobs, loading, jobsError, onRetryJobs, menuMode = "home" }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get("q") || "";
  const locationParam = searchParams.get("location") || "";
  const countryParam = searchParams.get("country") === "RW" ? "RW" : "";

  // Filter state
  const [locationFilter, setLocationFilter] = useState(locationParam || "All locations");
  const [countryFilter, setCountryFilter] = useState(countryParam || null);
  const [organizationFilter, setOrganizationFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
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
  const [debouncedHeroSearch, setDebouncedHeroSearch] = useState(query);
  const [isFilterPending, startFilterTransition] = useTransition();

  useEffect(() => setHeroSearch(query), [query]);
  useEffect(() => {
    setLocationFilter(locationParam || "All locations");
    setCountryFilter(countryParam || null);
    if (locationParam) {
      window.setTimeout(() => {
        document.querySelector(".results")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }
  }, [locationParam, countryParam]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedHeroSearch(heroSearch.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [heroSearch]);

  // Derived filter lists from jobs
  const organizations = [...new Set(jobs.map((job) => getOrganizationName(job, "")).filter(Boolean))].sort();
  const categories = [...new Set(jobs.map((job) => job.category).filter(Boolean))].sort();
  const jobFunctions = [...new Set(jobs.map((job) => job.job_function_primary).filter(Boolean))].sort();
  const allSectors = [...new Set(jobs.flatMap((job) => job.sectors || []).filter(Boolean))].sort();
  const seniorityLevels = [...new Set(jobs.map((job) => job.seniority_level).filter(Boolean))].sort();
  const contractTypes = [...new Set(jobs.map((job) => job.contract_type).filter(Boolean))].sort();
  const workArrangements = [...new Set(jobs.map((job) => job.work_arrangement).filter(Boolean))].sort();
  const organisationTypes = [...new Set(jobs.map((job) => job.organisation_type).filter(Boolean))].sort();
  const allSkills = [...new Set(jobs.flatMap((job) => job.skills || []).filter(Boolean))].sort();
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
    const search = debouncedHeroSearch.toLowerCase();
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

        const matchesSearch = !search || [job.title, job.organization, job.category, job.summary, job.description]
          .some((value) => typeof value === "string" && value.toLowerCase().includes(search));

        const matchesSkills = !skillsSet
          ? true
          : (job.skills || []).some((skill) => skillsSet.has(skill.toLowerCase()));

        const normalizedLocation = locationFilter.toLowerCase();
        const locationTerms = RWANDA_PROVINCE_TERMS[locationFilter] || [normalizedLocation];
        const matchesLocation = locationFilter === "All locations"
          || job.location_type === locationFilter
          || [job.city, job.location, job.duty_station].some((value) =>
            typeof value === "string" && locationTerms.some((term) => value.toLowerCase().includes(term)),
          );

        const matchesCountry = countryFilter === null || job.country_code === countryFilter;

        return matchesMenu && matchesSearch && matchesSkills && matchesLocation && matchesCountry &&
          (!organizationFilter || job.organization === organizationFilter) &&
          (!categoryFilter || job.category === categoryFilter) &&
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
  }, [jobs, query, locationFilter, countryFilter, organizationFilter, categoryFilter, jobFunctionFilter,
    sectorFilter, seniorityFilter, contractFilter, workArrangementFilter, organisationTypeFilter, debouncedHeroSearch,
    datePostedFilter, closingDateFilter, experienceFilter, skillsFilter, sort, menuMode]);
  const isSearching = heroSearch.trim() !== debouncedHeroSearch;

  const selectMapPlace = (province) => {
    const place = province === "Kigali Province" || province === "City of Kigali"
      ? "Kigali"
      : province;
    const params = new URLSearchParams({ country: "RW", location: place });
    navigate(`/jobs?${params.toString()}`);
  };

  const clearFilters = () => {
    startFilterTransition(() => {
      setLocationFilter("All locations");
      setCountryFilter(null);
      setOrganizationFilter("");
      setCategoryFilter("");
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
      setHeroSearch("");
      setHeroLocation("");
      setDebouncedHeroSearch("");
    });
    navigate("/");
  };
  const isMatchingJobs = isSearching || isFilterPending;

  return (
    <>
      <Hero
        onSelectMapPlace={selectMapPlace}
        searchValue={heroSearch}
        onSearchChange={setHeroSearch}
        locationValue={heroLocation}
        onLocationChange={setHeroLocation}
        onSubmit={(event) => {
          event.preventDefault();
          const nextQuery = heroSearch.trim();
          setLocationFilter(heroLocation.trim() || "All locations");
          const params = new URLSearchParams();
          if (nextQuery) params.set("q", nextQuery);
          if (heroLocation.trim()) params.set("location", heroLocation.trim());
          const search = params.toString();
          navigate(search ? `/?${search}` : "/");
        }}
      />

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
                eyebrow="REMOTE ROLES OPEN TO RWANDA APPLICANTS"
                title="Remote opportunities for Rwanda applicants"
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
            <button className="filter-drawer-overlay" type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />
          )}
          {filtersOpen && (
            <FilterPanel
              onClose={() => setFiltersOpen(false)}
              onClearFilters={clearFilters}
              locationFilter={locationFilter}
              setLocationFilter={(value) => startFilterTransition(() => setLocationFilter(value))}
              organizationFilter={organizationFilter}
              setOrganizationFilter={(value) => startFilterTransition(() => setOrganizationFilter(value))}
              categoryFilter={categoryFilter}
              setCategoryFilter={(value) => startFilterTransition(() => setCategoryFilter(value))}
              categories={categories}
              jobFunctionFilter={jobFunctionFilter}
              setJobFunctionFilter={(value) => startFilterTransition(() => setJobFunctionFilter(value))}
              sectorFilter={sectorFilter}
              setSectorFilter={(value) => startFilterTransition(() => setSectorFilter(value))}
              seniorityFilter={seniorityFilter}
              setSeniorityFilter={(value) => startFilterTransition(() => setSeniorityFilter(value))}
              contractFilter={contractFilter}
              setContractFilter={(value) => startFilterTransition(() => setContractFilter(value))}
              workArrangementFilter={workArrangementFilter}
              setWorkArrangementFilter={(value) => startFilterTransition(() => setWorkArrangementFilter(value))}
              organisationTypeFilter={organisationTypeFilter}
              setOrganisationTypeFilter={(value) => startFilterTransition(() => setOrganisationTypeFilter(value))}
              datePostedFilter={datePostedFilter}
              setDatePostedFilter={(value) => startFilterTransition(() => setDatePostedFilter(value))}
              closingDateFilter={closingDateFilter}
              setClosingDateFilter={(value) => startFilterTransition(() => setClosingDateFilter(value))}
              experienceFilter={experienceFilter}
              setExperienceFilter={(value) => startFilterTransition(() => setExperienceFilter(value))}
              skillsFilter={skillsFilter}
              setSkillsFilter={setSkillsFilter}
              organizations={organizations}
            />
          )}
          <section className="results" aria-labelledby="results-title" aria-busy={loading || isMatchingJobs}>
            <div className="results-heading">
              <div>
                <p className="eyebrow-small">RWANDA JOB OPPORTUNITIES</p>
                <h2 id="results-title">
                  {menuMode === "internships" ? "Internship opportunities" : menuMode === "graduate" ? "Graduate opportunities" : "Find your next role"}
                </h2>
                <div className="result-count" aria-live="polite" aria-busy={loading || isMatchingJobs}>
                  {loading
                    ? <><BridgeMark className="bridge-mark-inline" /> Fetching jobs</>
                    : isMatchingJobs
                      ? <LoadProgress compact label="Matching jobs" steps={[
                        { label: "Read available jobs", complete: true },
                        { label: "Match current search and filters", complete: false },
                      ]} />
                      : `${visibleJobs.length} matching ${visibleJobs.length === 1 ? "job" : "jobs"}`}
                </div>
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
            {categoryOptions.length > 0 && (
              <div className="job-category-quick-filter" aria-label="Filter jobs by category">
                <span className="job-category-quick-label">Browse by category</span>
                <div className="job-category-quick-list">
                  {categoryOptions.map((category) => {
                    const isJobFunction = jobs.some((job) => job.job_function_primary === category);
                    const isActive = isJobFunction
                      ? jobFunctionFilter === category
                      : sectorFilter === category;
                    return (
                      <button
                        key={`quick-category-${category}`}
                        type="button"
                        className={`job-category-quick-button${isActive ? " job-category-quick-button-active" : ""}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          startFilterTransition(() => {
                            setJobFunctionFilter(isJobFunction ? category : "");
                            setSectorFilter(isJobFunction ? "" : category);
                          });
                        }}
                      >
                        {category}
                      </button>
                    );
                  })}
                  {(jobFunctionFilter || sectorFilter) && (
                    <button
                      type="button"
                      className="job-category-quick-clear"
                      onClick={() => startFilterTransition(() => {
                        setJobFunctionFilter("");
                        setSectorFilter("");
                      })}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="job-list">
              {loading
                ? <div className="job-skeleton-list" role="status" aria-label="Loading job listings">
                    {Array.from({ length: 4 }, (_, index) => <JobCardSkeleton key={index} />)}
                  </div>
                : jobsError
                  ? <div className="api-message" role="alert">
                      <p>Could not load opportunities: {jobsError}</p>
                      {onRetryJobs && <button className="button button-secondary" type="button" onClick={onRetryJobs}>Retry</button>}
                    </div>
                  : visibleJobs.length
                ? visibleJobs.map((job) => <JobCard key={job.id} job={job} />)
                : <div className="empty-state"><MenuIcon name="search-off" className="empty-icon" /><h3>No matching opportunities</h3><p>Try another keyword or clear the selected filters.</p><button className="button button-secondary" type="button" onClick={clearFilters}>Clear filters</button></div>}
            </div>
            <p className="demo-disclaimer">Always confirm the role, deadline, and application process on the official employer or source portal.</p>
          </section>
        </div>
        <section className="discovery-trust" aria-labelledby="discovery-trust-title">
          <div className="trust-heading">
            <p className="eyebrow-small">HOW JOBBRIDGE WORKS</p>
            <h2 id="discovery-trust-title">Find a Rwanda role and apply through its official source</h2>
          </div>
          <div className="trust-grid">
            <article>
              <span>01</span>
              <h3>Search Rwanda roles</h3>
              <p>Browse jobs based in Rwanda and remote roles open to Rwanda applicants.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Check the details</h3>
              <p>Review the location, deadline, employer, and original listing.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Apply directly</h3>
              <p>Use the employer’s official application link.</p>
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
  const [jobLoadProgress, setJobLoadProgress] = useState({ progress: 0, loaded: 0, total: null });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [jobError, setJobError] = useState("");
  const [saved, setSaved] = useState(() => getSavedJobs().includes(slug));
  const [saveError, setSaveError] = useState("");
  const [shareError, setShareError] = useState("");
  const [isSharing, setIsSharing] = useState(false);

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
    setJobLoadProgress({ progress: 0, loaded: 0, total: null });
    getJob(slug, (progress) => {
      if (active) setJobLoadProgress(progress);
    })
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
  }, [slug, loadAttempt]);

  if (loading) {
    return (
      <main className="not-found">
        <LoadProgress {...jobLoadProgress} unit="bytes" label="Fetching job details" steps={[
          { label: "Request job details", complete: Boolean(job) },
          { label: "Prepare opportunity page", complete: Boolean(job) },
        ]} />
      </main>
    );
  }
  if (jobError) {
    return <main className="not-found"><p className="eyebrow-small">UNABLE TO LOAD OPPORTUNITY</p><p role="alert">{jobError}</p><button className="button button-secondary" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Retry</button><Link className="button button-primary" to="/">Back to jobs</Link></main>;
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
  const handleShare = async () => {
    setShareError("");
    setIsSharing(true);
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, text: `${job.title} at ${job.organization}`, url: window.location.href });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        window.dispatchEvent(new CustomEvent("jobbridge-toast", { detail: "Job link copied" }));
      } else {
        throw new Error("Sharing is not supported by this browser.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") setShareError(error?.message || "Could not share this opportunity.");
    } finally {
      setIsSharing(false);
    }
  };
  return (
    <>
      <main className="detail-shell">
        <nav className="detail-breadcrumb" aria-label="Breadcrumb">
          <Link className="back-link" to="/"><MenuIcon name="collapse" /> <span>All opportunities</span></Link>
          <span aria-hidden="true">/</span>
          <span>{job.title || "Opportunity"}</span>
        </nav>
        {expired && <div className="expired-banner" role="status">This opportunity has passed its listed deadline. Check the employer portal for updates.</div>}
        <div className="detail-grid">
          <article className="detail-main">
            <div className="detail-org-row">
              <OrganizationImage job={job} large />
              <p className="organization-name">{getOrganizationName(job)}</p>
              <button
                className={`detail-save-button ${saved ? "detail-save-button-active" : ""}`}
                type="button"
                aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
                aria-pressed={saved}
                onClick={toggleSaved}
              >
                <MenuIcon name="heart" />
                <span>{saved ? "Saved" : "Save job"}</span>
              </button>
              <LoadingButton className="detail-share-button" type="button" onClick={handleShare} busy={isSharing} busyLabel="Sharing…" aria-label="Share this job">
                <><MenuIcon name="share" /><span>Share</span></>
              </LoadingButton>
            </div>
            {saveError && <p className="save-error" role="alert">{saveError} <button className="text-link" type="button" onClick={toggleSaved}>Retry</button></p>}
            {shareError && <p className="save-error" role="alert">{shareError} <button className="text-link" type="button" onClick={handleShare}>Retry</button></p>}
            <h1>{job.title || "Opportunity details"}</h1>
            <div className="detail-meta">
              <span><MenuIcon name="map-pin" /> {job.location || "Location not listed"}</span>
              <span><MenuIcon name="briefcase" /> {job.contract_type || "Type not listed"}</span>
              <span><MenuIcon name="calendar" /> Posted {formatDate(job.posted_at)}</span>
              <span><MenuIcon name="shield-check" /> {job.job_function_primary || "Function not listed"}</span>
              <span><MenuIcon name="filter" /> {job.seniority_level || "Not specified"}</span>
              <span><MenuIcon name="map-pin" /> {job.work_arrangement || "Not specified"}</span>
            </div>
            <div className="detail-apply-mobile"><ApplyLink job={job} /></div>
            <section className="detail-section">
              <h2>About the role</h2>
              <p>{job.summary || job.description || "A detailed summary is not available for this role."}</p>
            </section>
            {job.description && (
              <section className="detail-section">
                <h2>Full job description</h2>
                <p className="job-description">{job.description}</p>
              </section>
            )}
            <section className="detail-section">
              <h2>Responsibilities</h2>
              {Array.isArray(job.responsibilities) && job.responsibilities.length
                ? <ul>{job.responsibilities.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                : <p>Specific responsibilities were not listed.</p>}
            </section>
            <section className="detail-section">
              <h2>Qualifications</h2>
              {Array.isArray(job.qualifications) && job.qualifications.length
                ? <ul>{job.qualifications.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                : <p>Specific qualifications were not listed.</p>}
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
                <div><dt>Location</dt><dd>{job.location || "Not listed"}</dd></div>
                <div><dt>Contract</dt><dd>{job.contract_type || "Not listed"}</dd></div>
                <div><dt>Job function</dt><dd>{job.job_function_primary || "Not specified"}</dd></div>
                <div><dt>Sector</dt><dd>{(job.sectors && job.sectors.length) ? job.sectors.join(", ") : "Not specified"}</dd></div>
                <div><dt>Seniority</dt><dd>{job.seniority_level || "Not specified"}</dd></div>
                <div><dt>Work arrangement</dt><dd>{job.work_arrangement || "Not specified"}</dd></div>
                <div><dt>Organisation type</dt><dd>{job.organisation_type || "Not specified"}</dd></div>
                <div><dt>Experience</dt><dd>{job.experience_min_years !== null && job.experience_min_years !== undefined ? `${job.experience_min_years}+ years` : "Not specified"}</dd></div>
                <div><dt>Posted</dt><dd>{formatDate(job.posted_at)}</dd></div>
                <div><dt>Deadline</dt><dd className={expired ? "deadline-expired" : "deadline"}>{formatDate(job.deadline_at)}</dd></div>
                {job.source_name && <div><dt>Source</dt><dd>{job.source_name}</dd></div>}
                {job.source_url && job.source_url !== job.official_apply_url && (
                  <div>
                    <dt>Original listing</dt>
                    <dd>
                      <a className="text-link" href={job.source_url} target="_blank" rel="noopener noreferrer">
                        Open listing <MenuIcon name="external" />
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
              {(Array.isArray(job.skills) && job.skills.length > 0) && (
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

function SourcesPage() {
  return (
    <main className="about-page">
      <p className="eyebrow-small">ABOUT JOBBRIDGE</p>
      <h1>Find meaningful work, all in one place.</h1>
      <p className="about-intro">JobBridge brings opportunities together so you can discover roles and apply through the hiring organization's official process.</p>
      <section className="source-directory" aria-labelledby="job-sources-title">
        <p className="eyebrow-small">RWANDA OPPORTUNITY SOURCES</p>
        <h2 id="job-sources-title">ReliefWeb, Impactpool, Devex, and Unstop</h2>
        <p>JobBridge focuses on jobs located in Rwanda and remote opportunities that explicitly accept applicants from Rwanda. Admins can import CSV files or generate an import-ready CSV from official RSS feeds for the four approved providers.</p>
        <p>Each listing includes an application link when one is available. Review the role details and deadline before applying.</p>
      </section>
      <p className="about-note">JobBridge is an independent opportunity discovery platform. Always confirm role details and deadlines with the hiring organization.</p>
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
  const [authStep, setAuthStep] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [pendingProvider, setPendingProvider] = useState("");
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(supabase));
  const [hasSession, setHasSession] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [authRetryAction, setAuthRetryAction] = useState(null);
  const loginFormRef = useRef(null);
  const pendingProviderRef = useRef("");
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

  const retrySessionCheck = () => {
    setAuthNotice("");
    setAuthRetryAction(null);
    setIsCheckingSession(true);
    setSessionAttempt((attempt) => attempt + 1);
  };

  const checkProviderProfile = async () => {
    setPendingProvider("profile");
    setAuthNotice("");
    setAuthRetryAction(null);
    try {
      const user = await getCurrentProfile();
      pendingProviderRef.current = "";
      setAuthNotice(`Signed in as ${user.email} (${user.role}).`);
      navigate(dashboardPathForRole(user.role), { replace: true });
    } catch (error) {
      setAuthNotice(`Sign-in completed, but the profile check failed: ${error.message}`);
      setAuthRetryAction(() => checkProviderProfile);
    } finally {
      setPendingProvider("");
    }
  };

  const handlePasswordReset = async () => {
    const email = document.getElementById("login-email")?.value?.trim();
    if (!email) {
      setAuthNotice("Enter your email address before requesting password recovery.");
      return;
    }
    setAuthRetryAction(null);
    setIsResetting(true);
    setAuthNotice("");
    try {
      await sendPasswordReset(email);
      setAuthNotice("Password recovery instructions were sent if the account exists.");
    } catch (error) {
      setAuthNotice(`Password recovery failed: ${error.message}`);
      setAuthRetryAction(() => handlePasswordReset);
    } finally {
      setIsResetting(false);
    }
  };

  const watchAuthPopup = () => {
    const popup = authPopupRef.current;
    if (!popup) return;
    if (popup.closed) {
      authPopupRef.current = null;
      popupWatchRef.current = null;
      checkProviderProfile();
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
        setAuthRetryAction(() => () => {
          const currentUrl = new URL(window.location.href);
          currentUrl.searchParams.delete("error");
          currentUrl.searchParams.delete("error_description");
          window.history.replaceState({}, "", `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);
          setAuthNotice("");
          setAuthRetryAction(null);
        });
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
    checkProviderProfile();
    };

    const handlePopupMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== authPopupRef.current) return;
      if (event.data?.type === "jobbridge-oauth-success") {
        finishPopupSignIn();
      } else if (event.data?.type === "jobbridge-oauth-error") {
        closeAuthPopup();
        setPendingProvider("");
        setAuthNotice(`Sign-in failed: ${event.data.message}`);
        const provider = providers.find((item) => item.id === pendingProviderRef.current);
        setAuthRetryAction(provider ? () => () => handleProviderSignIn(provider) : null);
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
          setAuthRetryAction(() => retrySessionCheck);
        }
      });

    return () => {
      active = false;
      window.removeEventListener("message", handlePopupMessage);
      subscription.unsubscribe();
      closeAuthPopup();
    };
  }, [navigate, sessionAttempt]);

  const handleProviderSignIn = async (provider) => {
    if (allowUnauthenticatedAdmin) {
      const temporaryAdmin = {
        id: "temporary-admin",
        email: "temporary-admin@jobbridge.local",
        role: "admin",
      };
      setUser(temporaryAdmin);
      setProfileChecked(true);
      setDashboardStage("Loading managed listings");
      const managedJobs = await getManagedJobs((progress) => {
        if (!active) return;
        setDashboardProgress(progress);
        if (progress.total !== null) {
          setDashboardStage(`Loading managed listings (${progress.loaded}/${progress.total})`);
        }
      });
      if (active) setManagedJobs(managedJobs);
      if (active) setDashboardProgress({
        progress: 100,
        loaded: managedJobs.length,
        total: managedJobs.length,
      });
      return;
    }
    if (!isSupabaseConfigured) {
      setAuthNotice("Supabase sign-in is not configured. Set the VITE_SUPABASE_* variables and restart the frontend.");
      return;
    }

    const popup = window.open("about:blank", "jobbridge-oauth", "popup,width=520,height=680,resizable,scrollbars");
    if (!popup) {
      setAuthNotice("Your browser blocked the sign-in popup. Allow popups for this site, then try again.");
      setAuthRetryAction(() => () => handleProviderSignIn(provider));
      return;
    }

    authPopupRef.current = popup;
    popupWatchRef.current = window.setTimeout(watchAuthPopup, 500);
    pendingProviderRef.current = provider.id;
    setPendingProvider(provider.id);
    setAuthNotice("");
    setAuthRetryAction(null);
    try {
      const authorizationUrl = await signInWithProvider(provider.id);
      if (popup.closed) {
        closeAuthPopup();
        setPendingProvider("");
        pendingProviderRef.current = "";
        setAuthNotice("The sign-in popup was closed before authentication completed.");
        setAuthRetryAction(() => () => handleProviderSignIn(provider));
        return;
      }
      popup.location.href = authorizationUrl;
      popup.focus();
    } catch (error) {
      closeAuthPopup();
      setAuthNotice(`${provider.name} sign-in could not be started: ${error.message}`);
      setPendingProvider("");
      setAuthRetryAction(() => () => handleProviderSignIn(provider));
    }
  };

  if (isCheckingSession) {
    return <main className="login-shell"><LoadProgress label="Checking your profile" steps={[
      { label: "Check saved sign-in session", complete: false },
      { label: "Load account details", complete: false },
    ]} /></main>;
  }

  if (hasSession) {
    return (
      <main className="login-shell">
        <section className="login-card" aria-labelledby="already-signed-in-title">
          {(authStep || pendingProvider) ? (
            <LoadProgress label={authStep || (pendingProvider === "profile" ? "Checking your profile" : "Opening your account")} steps={[
              { label: "Verify sign-in details", complete: Boolean(hasSession) },
              { label: "Open the correct dashboard", complete: false },
            ]} />
          ) : (
            <>
              <p className="eyebrow-small">ACCOUNT ACTIVE</p>
              <h1 id="already-signed-in-title">You're already signed in</h1>
              <p className="login-copy" role={authRetryAction ? "alert" : undefined}>
                {authNotice || "Your JobBridge account is active."}
                {authRetryAction && <> <button className="text-link" type="button" onClick={() => authRetryAction()}>Retry</button></>}
              </p>
            </>
          )}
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
        {pendingProvider && (
          <LoadProgress
            label={pendingProvider === "profile" ? "Checking your profile" : "Opening your account"}
            steps={[
              { label: "Connect to the sign-in provider", complete: pendingProvider === "profile" },
              { label: "Verify your JobBridge profile", complete: false },
            ]}
          />
        )}
        <div className="social-login-options">
          {providers.map((provider) => (
            <LoadingButton
              className="social-login-button"
              key={provider.name}
              type="button"
              busy={pendingProvider === provider.id}
              busyLabel={`Opening ${provider.name}…`}
              disabled={Boolean(pendingProvider) || isSubmitting || isResetting}
              onClick={() => handleProviderSignIn(provider)}
            >
              <span className="social-login-provider-mark" aria-hidden="true">{provider.name.slice(0, 1)}</span>
              Continue with {provider.name}
            </LoadingButton>
          ))}
        </div>
        <div className="login-divider"><span>Or continue with email</span></div>
        <form ref={loginFormRef} onSubmit={async (event) => {
          event.preventDefault();
          if (!isSupabaseConfigured) {
            setAuthNotice("Supabase sign-in is not configured. Set the VITE_SUPABASE_* variables and restart the frontend.");
            return;
          }
          setIsSubmitting(true);
          setAuthStep("Checking details");
          setAuthNotice("");
          setAuthRetryAction(null);
          try {
            const signedInUser = await signInWithEmail(
              event.currentTarget.elements.namedItem("email").value,
              event.currentTarget.elements.namedItem("password").value,
            );
            setHasSession(true);
            setAuthStep("Opening your account");
            try {
              const user = await getCurrentProfile();
              navigate(dashboardPathForRole(user.role), { replace: true });
            } catch (error) {
              setAuthNotice(`Signed in as ${signedInUser.email}, but the API access check failed: ${error.message}`);
              setAuthRetryAction(() => async () => {
                try {
                  const user = await getCurrentProfile();
                  navigate(dashboardPathForRole(user.role), { replace: true });
                } catch (retryError) {
                  setAuthNotice(`The profile check failed: ${retryError.message}`);
                }
              });
            }
          } catch (error) {
            setAuthNotice(`Supabase sign-in failed: ${error.message}`);
            setAuthRetryAction(() => () => loginFormRef.current?.requestSubmit());
          } finally {
            setIsSubmitting(false);
            setAuthStep("");
          }
        }}>
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
          <label htmlFor="login-password">Password</label>
          <input id="login-password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required />
          <div className="login-options">
            <LoadingButton
              type="button"
              busy={isResetting}
              busyLabel="Checking details…"
              disabled={isSubmitting || Boolean(pendingProvider)}
              onClick={async () => {
                await handlePasswordReset();
              }}
            >
              Forgot password?
            </LoadingButton>
          </div>
          <LoadingButton className="button button-primary" type="submit" busy={isSubmitting} busyLabel={`${authStep || "Checking details"}…`} disabled={isResetting}>
            Continue with Email
          </LoadingButton>
        </form>
        {authNotice && <p className="login-notice" role={authRetryAction ? "alert" : "status"}>{authNotice} {authRetryAction && <button className="text-link" type="button" onClick={() => authRetryAction()}>Retry</button>}</p>}
        <p className="login-signup">Accounts are created by invitation through JobBridge administrators.</p>
        </section>
      </div>
    </main>
  );
}

function SavedPage({ jobs, loading, jobsError, onRetryJobs }) {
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
        <div className="api-message" role="alert">
          <p>Could not load saved opportunities: {jobsError}</p>
          {onRetryJobs && <button className="button button-secondary" type="button" onClick={onRetryJobs}>Retry</button>}
        </div>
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

function CandidateDashboard({ user, jobs, jobsLoading, jobsError, onRetryJobs }) {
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
          <div className="api-message" role="alert">
            <p>Could not load saved opportunities: {jobsError}</p>
            {onRetryJobs && <button className="button button-secondary" type="button" onClick={onRetryJobs}>Retry</button>}
          </div>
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
  const [dashboardProgress, setDashboardProgress] = useState({ progress: null, loaded: 0, total: null });
  const [dashboardStage, setDashboardStage] = useState("Checking your profile");
  const [profileChecked, setProfileChecked] = useState(false);
  const [dashboardLoadAttempt, setDashboardLoadAttempt] = useState(0);
  const [dashboardError, setDashboardError] = useState("");
  const [form, setForm] = useState(emptyJobForm);
  const [editingSlug, setEditingSlug] = useState("");
  const actionLockRef = useRef(false);
  const csvInputRef = useRef(null);
  const enhanceCsvInputRef = useRef(null);
  const [activeAction, setActiveAction] = useState("");
  const [retryAction, setRetryAction] = useState(null);
  const [csvUploadProgress, setCsvUploadProgress] = useState(null);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [csvImportReport, setCsvImportReport] = useState([]);
  const jobFormRef = useRef(null);
  const [managedSearch, setManagedSearch] = useState("");
  const [managedStatus, setManagedStatus] = useState("all");
  const [reviewingSlug, setReviewingSlug] = useState("");
  const [reviewForm, setReviewForm] = useState({
    eligibilityStatus: "",
    evidenceUrl: "",
    evidenceReason: "",
  });
  const [csvSourceName, setCsvSourceName] = useState("");
  const [rssFeedUrls, setRssFeedUrls] = useState({
    ReliefWeb: "https://reliefweb.int/jobs/rss.xml",
    Impactpool: "",
    Devex: "",
    Unstop: "",
  });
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
      setLoading(true);
      setDashboardError("");
      setProfileChecked(false);
      setDashboardStage("Checking your profile");
      setDashboardProgress({ progress: null, loaded: 0, total: null });
      try {
        if (allowUnauthenticatedAdmin) {
          const temporaryAdmin = {
            id: "temporary-admin",
            email: "temporary-admin@jobbridge.local",
            role: "admin",
          };
          setUser(temporaryAdmin);
          setProfileChecked(true);
          setDashboardStage("Loading managed listings");
          const managedJobs = await getManagedJobs((progress) => {
            if (!active) return;
            setDashboardProgress(progress);
            if (progress.total !== null) {
              setDashboardStage(`Loading managed listings (${progress.loaded}/${progress.total})`);
            }
          });
          if (active) setManagedJobs(managedJobs);
          if (active) setDashboardProgress({
            progress: 100,
            loaded: managedJobs.length,
            total: managedJobs.length,
          });
          return;
        }
        if (!isSupabaseConfigured) {
          throw new Error("Supabase sign-in is not configured for this application.");
        }
        const currentUser = await getCurrentProfile();
        if (!active) return;
        setUser(currentUser);
        setProfileChecked(true);
        if (currentUser.role === "admin" || currentUser.role === "employer") {
          setDashboardStage("Loading your listings");
          const jobs = await getManagedJobs((progress) => {
            if (!active) return;
            setDashboardProgress(progress);
            if (progress.total !== null) {
              setDashboardStage(`Loading managed listings (${progress.loaded}/${progress.total})`);
            }
          });
          if (active) setManagedJobs(jobs);
          if (active) setDashboardProgress({ progress: 100, loaded: jobs.length, total: jobs.length });
        }
      } catch (error) {
        if (active) {
          setDashboardError(error.message);
          setRetryAction(() => () => setDashboardLoadAttempt((attempt) => attempt + 1));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [dashboardLoadAttempt]);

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
    event?.preventDefault();
    if (!beginAction("save")) return;
    setFormError("");
    setDashboardError("");
    setNotice("");
    setRetryAction(null);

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
        ...(isAdmin && form.status !== "active" ? { status: form.status } : {}),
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
      setRetryAction(() => () => jobFormRef.current?.requestSubmit());
    } finally {
      endAction();
    }
  };

  const handleDelete = async (job, skipConfirmation = false) => {
    if (actionLockRef.current || (!skipConfirmation && !window.confirm(`Delete "${job.title}"? This cannot be undone.`))) return;
    if (!beginAction(`delete:${job.slug}`)) return;
    setNotice("");
    setDashboardError("");
    setFormError("");
    setRetryAction(null);
    try {
      await deleteJob(job.slug);
      setManagedJobs((current) => current.filter((item) => item.slug !== job.slug));
      if (editingSlug === job.slug) resetForm();
      setNotice("Job listing deleted.");
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => () => handleDelete(job, true));
    } finally {
      endAction();
    }
  };

  const importCsvFiles = async (files) => {
    if (!files.length || !beginAction("import-csv")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");
    setCsvImportReport([]);
    setRetryAction(null);
    const report = [];
    const fileErrors = [];
    const totals = { imported: 0, updated: 0, skipped: 0, failed: 0 };
    try {
      for (const [index, file] of files.entries()) {
        const fileProgress = (progress) => ({
          ...progress,
          fileName: file.name,
          fileIndex: index + 1,
          fileCount: files.length,
        });
        const lowerFileName = file.name.toLowerCase();
        const isXml = lowerFileName.endsWith(".xml") || lowerFileName.endsWith(".rss");
        if (!lowerFileName.endsWith(".csv") && !isXml) {
          const error = "Only CSV, XML, or RSS files can be inspected.";
          fileErrors.push(`${file.name}: ${error}`);
          report.push({ fileName: file.name, fileError: true, title: file.name, error });
          continue;
        }

        try {
          setCsvUploadProgress(fileProgress({
            stage: "reading",
            progress: null,
            loaded: 0,
            total: null,
          }));
          const fileText = await file.text();
          setCsvUploadProgress(fileProgress({
            stage: "uploading",
            progress: null,
            loaded: 0,
            total: null,
          }));
          const result = isXml
            ? await importJobsFromXml(fileText, (progress) => {
              const processing = progress.progress === 100;
              setCsvUploadProgress(fileProgress({
                ...progress,
                progress: processing ? null : progress.progress,
                stage: processing ? "processing" : "uploading",
              }));
            })
            : await importJobsFromCsv(fileText, csvSourceName, (progress) => {
            const processing = progress.progress === 100;
            setCsvUploadProgress(fileProgress({
              ...progress,
              progress: processing ? null : progress.progress,
              stage: processing ? "processing" : "uploading",
            }));
            });
          totals.imported += result.imported;
          totals.updated += result.updated;
          totals.skipped += result.skipped;
          totals.failed += result.failed;
          report.push(...result.results.map((row) => ({ ...row, fileName: file.name })));
        } catch (error) {
          fileErrors.push(`${file.name}: ${error.message}`);
          report.push({
            fileName: file.name,
            fileError: true,
            title: file.name,
            error: error.message,
          });
        }
      }

      setCsvUploadProgress((current) => ({
        ...current,
        stage: "refreshing",
        progress: null,
      }));
      setCsvImportReport(report);
      setManagedJobs(await getManagedJobs());
      const eligibilitySummary = summarizeCsvEligibility(report);
      const eligibilityNotice = eligibilitySummary ? ` ${eligibilitySummary}.` : "";
      const reviewSummary = summarizeCsvReview(report);
      const reviewNotice = reviewSummary
        ? ` Draft checks before approval: ${reviewSummary}.`
        : "";
      const fileCount = files.length;
      setNotice(`${fileCount} CSV/XML/RSS file${fileCount === 1 ? "" : "s"} checked: ${totals.imported} Rwanda-matched draft${totals.imported === 1 ? "" : "s"} saved, ${totals.updated} existing listings updated for review, ${totals.skipped} non-Rwanda or unconfirmed rows skipped, ${totals.failed} rows failed.${eligibilityNotice}${reviewNotice}`);
      const rowErrorSummary = summarizeCsvRowErrors(report);
      const failureSummary = [...fileErrors, rowErrorSummary].filter(Boolean).join(" | ");
      if (failureSummary) setDashboardError(failureSummary);
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => async () => {
        try {
          setManagedJobs(await getManagedJobs());
          setDashboardError("");
        } catch (refreshError) {
          setDashboardError(refreshError.message);
        }
      });
    } finally {
      setCsvUploadProgress(null);
      endAction();
    }
  };

  const handleImportCsv = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    return importCsvFiles(files);
  };

  const handleEnhanceCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !beginAction("enhance-csv")) return;
    setDashboardError("");
    setNotice("");
    setRetryAction(null);
    try {
      const csv = await file.text();
      const result = await enhanceJobsCsv(csv);
      const downloadUrl = URL.createObjectURL(
        new Blob([result.csv], { type: "text/csv;charset=utf-8" }),
      );
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = "jobbridge-enhanced.csv";
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      setNotice(`Code agent enhanced ${result.enhanced} row${result.enhanced === 1 ? "" : "s"}, left ${result.unchanged} unchanged, and flagged ${result.failed} failed row${result.failed === 1 ? "" : "s"}.`);
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => handleEnhanceCsv);
    } finally {
      endAction();
    }
  };

  const handleGenerateCsvFromFeeds = async () => {
    if (!beginAction("generate-rss-csv")) return;
    setDashboardError("");
    setNotice("");
    setRetryAction(null);

    try {
      const result = await generateRwandaCsvFromFeeds(rssFeedUrls);
      if (result.exported > 0) {
        const downloadUrl = URL.createObjectURL(
          new Blob([result.csv], { type: "text/csv;charset=utf-8" }),
        );
        const downloadLink = document.createElement("a");
        downloadLink.href = downloadUrl;
        downloadLink.download = "jobbridge-rwanda-rss-jobs.csv";
        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      }

      const sourceSummary = result.results
        .map((source) => `${source.source}: ${source.exported} exported, ${source.skipped} skipped`)
        .join(" | ");
      setNotice(result.exported
        ? `CSV generated with ${result.exported} import-ready Rwanda job${result.exported === 1 ? "" : "s"}. ${sourceSummary}`
        : "No import-ready Rwanda jobs found. Feeds must include a Rwanda-eligible listing, description, and HTTPS application link.");
      const feedErrors = result.results
        .filter((source) => source.error)
        .map((source) => `${source.source}: ${source.error}`);
      if (feedErrors.length) {
        setDashboardError(feedErrors.join(" | "));
        setRetryAction(() => handleGenerateCsvFromFeeds);
      }
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => handleGenerateCsvFromFeeds);
    } finally {
      endAction();
    }
  };

  const updateRssFeedUrl = (event) => {
    const { name, value } = event.target;
    setRssFeedUrls((current) => ({ ...current, [name]: value }));
  };

  const handlePublishAllDrafts = async () => {
    if (actionLockRef.current) return;
    if (!window.confirm("Publish all approved, verified, unexpired draft listings with valid HTTPS application links?")) return;

    if (!beginAction("publish")) return;
    setDashboardError("");
    setFormError("");
    setNotice("");
    setRetryAction(null);
    try {
      const result = await publishAllDraftJobsNow();
      setManagedJobs(await getManagedJobs());
      setNotice(result.published
        ? `${result.published} approved draft listing${result.published === 1 ? "" : "s"} published to the database.`
        : "No approved, verified draft listings are currently eligible for publication.");
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => handlePublishAllDrafts);
    } finally {
      endAction();
    }
  };

  const refreshManagedJobs = async () => {
    try {
      setManagedJobs(await getManagedJobs());
      setDashboardError("");
      setRetryAction(null);
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => refreshManagedJobs);
    }
  };

  const handleReviewAndPublish = async (event, job) => {
    event?.preventDefault();
    if (actionLockRef.current || !window.confirm(`Approve and publish "${job.title}"? It will become publicly visible.`)) return;
    if (!beginAction(`review-publish:${job.slug}`)) return;
    setDashboardError("");
    setFormError("");
    setNotice("");
    setRetryAction(null);
    try {
      await approveManagedJob(job.slug, reviewForm.eligibilityStatus, {
        sourceUrl: reviewForm.evidenceUrl,
        reason: reviewForm.evidenceReason,
      });
      const result = await publishManagedJob(job.slug);
      setManagedJobs((current) => current.map((item) => item.slug === job.slug
        ? {
          ...item,
          status: result.job.status,
          review_status: "approved",
          eligibility_status: reviewForm.eligibilityStatus,
        }
        : item));
      setReviewingSlug("");
      setNotice(`"${job.title}" was approved and published.`);
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => refreshManagedJobs);
    } finally {
      endAction();
    }
  };

  const handlePublishOne = async (job) => {
    if (actionLockRef.current || !window.confirm(`Publish "${job.title}"? It will become publicly visible.`)) return;
    if (!beginAction(`publish:${job.slug}`)) return;
    setDashboardError("");
    setNotice("");
    setRetryAction(null);
    try {
      const result = await publishManagedJob(job.slug);
      setManagedJobs((current) => current.map((item) => item.slug === job.slug
        ? { ...item, status: result.job.status }
        : item));
      setNotice(`"${job.title}" was published.`);
    } catch (error) {
      setDashboardError(error.message);
      setRetryAction(() => refreshManagedJobs);
    } finally {
      endAction();
    }
  };

  const openReviewForm = (job) => {
    setReviewingSlug(job.slug);
    setReviewForm({
      eligibilityStatus: job.eligibility_status === "rwanda_eligible"
        ? "rwanda_eligible"
        : job.eligibility_status === "rwanda_based"
          ? "rwanda_based"
          : "",
      evidenceUrl: job.source_url || "",
      evidenceReason: "",
    });
    setDashboardError("");
    setNotice("");
  };

  if (loading) {
    return (
      <main className="dashboard-shell">
        <LoadProgress
          {...dashboardProgress}
          unit="jobs"
          label={dashboardStage}
          steps={[
            { label: "Verify your profile", complete: profileChecked },
            { label: "Load managed listings", complete: dashboardProgress.progress === 100 },
          ]}
        />
      </main>
    );
  }
  if (dashboardError && !user) {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow-small">ACCOUNT REQUIRED</p>
        <h1>Sign in to continue</h1>
        <p className="dashboard-copy">{dashboardError}</p>
        <button className="button button-secondary dashboard-button" type="button" onClick={() => retryAction?.()}>Retry</button>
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
    return     <CandidateDashboard user={user} jobs={jobs} jobsLoading={jobsLoading} jobsError={jobsError} onRetryJobs={onRetryJobs} />;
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
              accept=".csv,.xml,.rss,text/csv,application/rss+xml,text/xml,application/xml"
              multiple
              aria-label="Choose one or more jobs CSV, XML, or RSS files"
              onChange={handleImportCsv}
              disabled={isBusy}
            />
            <input
              ref={enhanceCsvInputRef}
              className="visually-hidden"
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose a jobs CSV to enhance"
              onChange={handleEnhanceCsv}
              disabled={isBusy}
            />
            <LoadingButton className="button button-secondary dashboard-button" type="button"
              onClick={() => csvInputRef.current?.click()} busy={activeAction === "import-csv"}
              busyLabel="Checking CSV files…" disabled={isBusy}>
              <><MenuIcon name="download" />Inspect and import CSV/XML/RSS files</>
            </LoadingButton>
            <LoadingButton className="button button-secondary dashboard-button" type="button"
              onClick={() => enhanceCsvInputRef.current?.click()} busy={activeAction === "enhance-csv"}
              busyLabel="Enhancing CSV…" disabled={isBusy}>
              <><MenuIcon name="download" />Enhance CSV with code rules</>
            </LoadingButton>
            {activeAction === "import-csv" && csvUploadProgress && (
              <LoadProgress
                loaded={csvUploadProgress.loaded}
                total={csvUploadProgress.total}
                progress={["processing", "refreshing"].includes(csvUploadProgress.stage) ? null : csvUploadProgress.progress}
                unit="bytes"
                label={csvUploadProgress.fileName
                  ? `File ${csvUploadProgress.fileIndex} of ${csvUploadProgress.fileCount}: ${csvUploadProgress.stage === "reading" ? "Reading" : csvUploadProgress.stage === "processing" ? "Checking rows" : csvUploadProgress.stage === "refreshing" ? "Updating listings" : "Uploading"} ${csvUploadProgress.fileName}`
                  : "Updating your listings"}
                steps={[
                  { label: "Read the selected CSV", complete: csvUploadProgress.stage !== "reading" },
                  { label: "Upload file bytes", complete: ["processing", "refreshing"].includes(csvUploadProgress.stage) },
                  { label: "Validate and import rows", complete: csvUploadProgress.stage === "refreshing" },
                  { label: "Refresh managed listings", complete: false },
                ]}
              />
            )}
            <label className="dashboard-ingest-source">
              Default provider if the CSV has no source column or listing URL
              <select value={csvSourceName} onChange={(event) => setCsvSourceName(event.target.value)} disabled={isBusy}>
                <option value="">Detect from CSV</option>
                {RSS_SOURCE_NAMES.map((sourceName) => <option key={sourceName} value={sourceName}>{sourceName}</option>)}
              </select>
            </label>
            <section className="dashboard-rss-form" aria-labelledby="rss-csv-title">
              <h2 id="rss-csv-title">Generate CSV from RSS feeds</h2>
              <p>Enter official HTTPS RSS feed URLs for the provider sites. Only Rwanda-eligible entries with a description and direct application link are exported.</p>
              {RSS_SOURCE_NAMES.map((sourceName) => (
                <label key={sourceName}>
                  {sourceName} RSS feed URL
                  <input
                    type="url"
                    name={sourceName}
                    value={rssFeedUrls[sourceName]}
                    onChange={updateRssFeedUrl}
                    placeholder={`Paste ${sourceName} RSS feed URL`}
                    autoComplete="url"
                  />
                </label>
              ))}
              <LoadingButton
                className="button button-primary dashboard-button"
                type="button"
                onClick={handleGenerateCsvFromFeeds}
                busy={activeAction === "generate-rss-csv"}
                busyLabel="Fetching feeds…"
                disabled={isBusy}
              >
                <><MenuIcon name="download" />Generate CSV from feeds</>
              </LoadingButton>
              {activeAction === "generate-rss-csv" && <LoadProgress label="Fetching and checking feed entries" steps={[{ label: "Fetch configured feeds", complete: false }, { label: "Prepare import-ready CSV", complete: false }]} />}
            </section>
            <LoadingButton className="button button-secondary dashboard-button" type="button" onClick={handlePublishAllDrafts}
              busy={activeAction === "publish"} busyLabel="Publishing approved jobs…" disabled={isBusy}>
              <><MenuIcon name="send" />Publish all approved jobs</>
            </LoadingButton>
            {activeAction === "publish" && <LoadProgress label="Publishing approved jobs" steps={[{ label: "Validate approved listings", complete: false }, { label: "Publish eligible jobs", complete: false }]} />}
            <p className="dashboard-ingest-help">Choose multiple CSV files to check them one by one. Rows are checked for Rwanda evidence and supported providers. Accepted jobs are saved as drafts—not published—and missing listing or application links are flagged for review. Up to 100 rows per file.</p>
            <a
              className="text-link dashboard-ingest-help"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFFtitle,organization,location,application_url,source_url,source,country code,description\r\n")}`}
              download="jobbridge-rwanda-jobs-template.csv"
            >
              Download CSV template
            </a>
          </div>
        )}
      </div>
      {dashboardError && (
        <p className="dashboard-message dashboard-message-error" role="alert">
          <MenuIcon name="alert-circle" className="message-icon" />
          {dashboardError}
          {retryAction && <button className="text-link" type="button" onClick={() => retryAction()}>Retry</button>}
        </p>
      )}
      {notice && <p className="dashboard-message" role="status"><MenuIcon name="check-circle" className="message-icon" />{notice}</p>}
      {isAdmin && csvImportReport.length > 0 && (
        <section className="csv-import-report" aria-labelledby="csv-import-report-title">
          <div className="csv-import-report-heading">
            <div>
              <p className="eyebrow-small">AUTOMATED FILE AND ROW CHECK</p>
              <h2 id="csv-import-report-title">CSV inspection report</h2>
            </div>
            <span>
              {new Set(csvImportReport.map((row) => row.fileName)).size} file
              {new Set(csvImportReport.map((row) => row.fileName)).size === 1 ? "" : "s"} ·{" "}
              {csvImportReport.filter((row) => !row.fileError).length} rows checked
            </span>
          </div>
          <ol className="csv-import-report-list">
            {csvImportReport.map((row) => {
              const status = row.fileError ? "failed" : row.imported
                ? row.reviewRequired ? "review" : "draft"
                : row.updated ? "updated" : row.skipped ? "skipped" : "failed";
              const statusLabel = {
                review: "Draft · needs review",
                draft: "Draft saved",
                updated: "Existing listing updated",
                skipped: "Skipped",
                failed: "Needs attention",
              }[status];
              const details = [
                row.eligibilityReason,
                ...(row.reviewReasons || []),
                row.reason,
                row.error,
              ].filter(Boolean);

              return (
                <li className={`csv-import-report-row csv-import-report-${status}`} key={`${row.fileName}-${row.fileError ? "file" : row.row}`}>
                  <div className="csv-import-report-main">
                    <span className="csv-import-report-row-number">
                      {row.fileError ? row.fileName : `${row.fileName} · row ${row.row}`}
                    </span>
                    <strong>{row.title || `CSV row ${row.row}`}</strong>
                    <span className="csv-import-report-status">{statusLabel}</span>
                  </div>
                  {details.length > 0 && (
                    <ul className="csv-import-report-details">
                      {details.map((detail, index) => <li key={`${row.row}-${index}`}>{detail}</li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {isAdmin && (
        <section className="dashboard-stats" aria-label="Job listing overview">
          {jobStats.map((stat) => <article className="dashboard-stat" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></article>)}
        </section>
      )}

      <section className="dashboard-panel" aria-labelledby="job-form-title">
        <h2 id="job-form-title">{editingSlug ? "Edit job listing" : "Create a job listing"}</h2>
        <form ref={jobFormRef} className="dashboard-form" onSubmit={handleSave}>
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
                {form.status === "active" && <option value="active" disabled>Active (published)</option>}
                <option value="closed">Closed</option>
              </select>
            </label>
          )}
          {formError && <p className="dashboard-message dashboard-message-error dashboard-form-wide" role="alert"><MenuIcon name="alert-circle" className="message-icon" />{formError} {retryAction && <button className="text-link" type="button" onClick={() => retryAction()}>Retry</button>}</p>}
          <div className="dashboard-form-actions dashboard-form-wide">
            <LoadingButton className="button button-primary dashboard-button" type="submit" busy={activeAction === "save"}
              busyLabel={editingSlug ? "Saving changes…" : "Saving job…"} disabled={isBusy}>
              <><MenuIcon name="save" />{editingSlug ? "Update job listing" : "Save job listing"}</>
            </LoadingButton>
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
                <div className="dashboard-job-statuses">
                  <span className={`dashboard-status dashboard-status-${job.status}`}>{job.status}</span>
                  {isAdmin && job.status === "draft" && (
                    <span className={`dashboard-review-status dashboard-review-${job.review_status || "pending"}`}>
                      {job.review_status === "approved" ? "Approved" : "Needs review"}
                    </span>
                  )}
                </div>
                <div className="dashboard-job-actions">
                  {canEditJob(job) && <button className="text-link dashboard-row-action" type="button" disabled={isBusy} onClick={() => {
                    setForm(jobToForm(job));
                    setEditingSlug(job.slug);
                    setFormError("");
                    setNotice("");
                  }}><MenuIcon name="pencil" />Edit</button>}
                  {canEditJob(job) && <LoadingButton className="text-link dashboard-row-action dashboard-delete" type="button"
                    busy={activeAction === `delete:${job.slug}`} busyLabel="Deleting listing…" disabled={isBusy}
                    aria-label={`Delete job listing: ${job.title}`} onClick={() => handleDelete(job)}>
                    <><MenuIcon name="trash" />Delete listing</>
                  </LoadingButton>}
                  {isAdmin && job.status === "draft" && job.review_status === "approved" && (
                    <LoadingButton className="text-link dashboard-row-action" type="button"
                      busy={activeAction === `publish:${job.slug}`} busyLabel="Publishing…" disabled={isBusy}
                      onClick={() => handlePublishOne(job)}>
                      <><MenuIcon name="send" />Publish this job</>
                    </LoadingButton>
                  )}
                  {isAdmin && job.status === "draft" && job.review_status !== "approved" && (
                    <button className="text-link dashboard-row-action" type="button" disabled={isBusy}
                      onClick={() => openReviewForm(job)}>
                      <><MenuIcon name="check-circle" />Review &amp; publish</>
                    </button>
                  )}
                  {!canEditJob(job) && <span className="dashboard-readonly">Only draft listings can be changed.</span>}
                </div>
                {isAdmin && reviewingSlug === job.slug && job.status === "draft" && (
                  <form className="dashboard-approval-form" onSubmit={(event) => handleReviewAndPublish(event, job)}>
                    <p>Confirm this job is available to Rwanda-based applicants, then provide the HTTPS evidence source.</p>
                    <label>
                      Rwanda eligibility
                      <select required value={reviewForm.eligibilityStatus}
                        onChange={(event) => setReviewForm((current) => ({ ...current, eligibilityStatus: event.target.value }))}>
                        <option value="">Select eligibility</option>
                        <option value="rwanda_based">Based in Rwanda</option>
                        <option value="rwanda_eligible">Rwanda applicants eligible</option>
                      </select>
                    </label>
                    <label>
                      Evidence URL
                      <input type="url" pattern="https://.*" required value={reviewForm.evidenceUrl}
                        onChange={(event) => setReviewForm((current) => ({ ...current, evidenceUrl: event.target.value }))}
                        placeholder="https://…" />
                    </label>
                    <label className="dashboard-approval-reason">
                      Why this listing is Rwanda-eligible
                      <textarea required maxLength={1000} rows={2} value={reviewForm.evidenceReason}
                        onChange={(event) => setReviewForm((current) => ({ ...current, evidenceReason: event.target.value }))} />
                    </label>
                    <div className="dashboard-approval-actions">
                      <LoadingButton className="button button-primary dashboard-button" type="submit"
                        busy={activeAction === `review-publish:${job.slug}`} busyLabel="Approving and publishing…" disabled={isBusy}>
                        <><MenuIcon name="send" />Approve &amp; publish</>
                      </LoadingButton>
                      <button className="button button-secondary dashboard-button" type="button" disabled={isBusy}
                        onClick={() => setReviewingSlug("")}>Cancel</button>
                    </div>
                  </form>
                )}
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
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsProgress, setJobsProgress] = useState({ progress: 0, loaded: 0, total: null });
  const [jobsLoadAttempt, setJobsLoadAttempt] = useState(0);
  const [showJobsLoader, setShowJobsLoader] = useState(false);
  const [jobsError, setJobsError] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [theme, setTheme] = useState(() => {
    try {
      const savedTheme = localStorage.getItem("jobbridge-theme");
      return savedTheme === "dark" ? "dark" : "light";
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
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      } else if (event.key === "Escape") {
        setCommandOpen(false);
      }
    };
    const handleToast = (event) => {
      setToastMessage(typeof event.detail === "string" ? event.detail : "Done");
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("jobbridge-toast", handleToast);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("jobbridge-toast", handleToast);
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timeout = window.setTimeout(() => setToastMessage(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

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
    const loaderTimer = window.setTimeout(() => {
      if (active) setShowJobsLoader(true);
    }, 180);
    setJobsLoading(true);
    setJobsError("");
    setJobsProgress({ progress: 0, loaded: 0, total: null });
    getJobs((progress) => {
      if (active) setJobsProgress(progress);
    })
      .then((result) => {
        if (active) setJobs(result);
      })
      .catch((error) => {
        if (active) setJobsError(error.message);
      })
      .finally(() => {
        if (active) {
          window.clearTimeout(loaderTimer);
          setJobsLoading(false);
        }
      });
    return () => {
      active = false;
      window.clearTimeout(loaderTimer);
    };
  }, [jobsLoadAttempt]);

  const retryJobs = () => {
    setJobsLoading(true);
    setJobsError("");
    setJobsLoadAttempt((attempt) => attempt + 1);
  };

  const routeNeedsJobIndex = JOB_INDEX_ROUTES.has(pathname);
  useEffect(() => {
    if (!routeNeedsJobIndex && showJobsLoader) setShowJobsLoader(false);
  }, [routeNeedsJobIndex, showJobsLoader]);

  if (showJobsLoader && routeNeedsJobIndex) {
    return <BridgeLoader
      progress={jobsProgress.total !== null && Number.isFinite(jobsProgress.progress) ? jobsProgress.progress : undefined}
      message="Fetching jobs"
      done={!jobsLoading && !jobsError}
      error={jobsError || undefined}
      onRetry={retryJobs}
      onArrive={() => setShowJobsLoader(false)}
      logoSrc="/logo.png"
    />;
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "app-shell-collapsed" : ""}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        isLoggedIn={allowUnauthenticatedAdmin || isLoggedIn}
      />
      <div className="app-content">
        <Header
          onToggleNavigation={() => setMobileSidebarOpen((open) => !open)}
          navigationOpen={mobileSidebarOpen}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          isLoggedIn={allowUnauthenticatedAdmin || isLoggedIn}
          onOpenCommand={() => setCommandOpen(true)}
        />
        <Routes>
          <Route path="/" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} />} />
          <Route path="/jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} />} />
          <Route path="/map" element={<MapPage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} />} />
          <Route path="/internships" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} menuMode="internships" />} />
          <Route path="/graduate-jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} menuMode="graduate" />} />
          <Route path="/jobs/:slug" element={<JobDetailPage jobs={jobs} />} />
          <Route path="/saved" element={<SavedPage jobs={jobs} loading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} />} />
          <Route path="/dashboard" element={<DashboardPage jobs={jobs} jobsLoading={jobsLoading} jobsError={jobsError} onRetryJobs={retryJobs} />} />
          <Route path="/admin/dashboard" element={<DashboardPage requiredRole="admin" />} />
          <Route path="/employer/dashboard" element={<DashboardPage requiredRole="employer" />} />
          <Route path="/sources" element={<SourcesPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<main className="not-found"><h1>Page not found</h1><Link className="button button-primary" to="/">Back to jobs</Link></main>} />
        </Routes>
        <CommandPalette open={commandOpen} jobs={jobs} onClose={() => setCommandOpen(false)} />
        {toastMessage && <div className="toast-message" role="status"><MenuIcon name="check-circle" />{toastMessage}</div>}
      </div>
    </div>
  );
}


