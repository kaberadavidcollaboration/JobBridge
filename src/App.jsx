import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { createJob, deleteJob, fetchRwandaSourcesNow, fetchWeWorkRemotelyJobsNow, getJob, getJobs, getManagedJobs, importJobsFromCsv, publishAllDraftJobsNow, updateJob } from "./lib/api.js";
import { getCurrentProfile, isSupabaseConfigured, sendPasswordReset, signInWithEmail, signInWithProvider, signOut, supabase } from "./lib/supabase.js";
import {
  JOB_FUNCTIONS, SECTORS, SENIORITY_LEVELS, CONTRACT_TYPES, WORK_ARRANGEMENTS,
  ORGANISATION_TYPES, DATE_POSTED_OPTIONS, CLOSING_DATE_OPTIONS,
  EXPERIENCE_RANGE_OPTIONS, COUNTRY_OPTIONS,
} from "./lib/taxonomy.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import Footer from "./components/Footer.jsx";
import FilterPanel from "./components/FilterPanel.jsx";
import MapPage from "./components/MapPage.jsx";
import MenuIcon from "./components/MenuIcon.jsx";
import JobCard, { ApplyLink, OrganizationImage } from "./components/JobCard.jsx";
import { JobCardSkeleton } from "./components/Skeleton.jsx";
import { deadlineLabel, formatDate, getOrganizationName, getSavedJobs, isExpired, saveJob } from "./lib/job-utils.js";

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
  const [filtersOpen, setFiltersOpen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 761px)").matches);
  const [heroSearch, setHeroSearch] = useState(query);
  const [heroLocation, setHeroLocation] = useState("");
  const [debouncedHeroSearch, setDebouncedHeroSearch] = useState(query);

  useEffect(() => setHeroSearch(query), [query]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedHeroSearch(heroSearch.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [heroSearch]);

  // Derived filter lists from jobs
  const organizations = [...new Set(jobs.map((job) => getOrganizationName(job, "")).filter(Boolean))].sort();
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
  const companyCount = new Set(jobs.map((job) => getOrganizationName(job, "")).filter(Boolean)).size;
  const today = new Date();
  const jobsAddedToday = jobs.filter((job) => {
    const posted = new Date(job.posted_at || "");
    return !Number.isNaN(posted.getTime()) &&
      posted.getFullYear() === today.getFullYear() &&
      posted.getMonth() === today.getMonth() &&
      posted.getDate() === today.getDate();
  }).length;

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
        const matchesLocation = locationFilter === "All locations"
          || job.location_type === locationFilter
          || [job.city, job.location].some((value) => typeof value === "string" && value.toLowerCase().includes(normalizedLocation));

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
    sectorFilter, seniorityFilter, contractFilter, workArrangementFilter, organisationTypeFilter, debouncedHeroSearch,
    datePostedFilter, closingDateFilter, experienceFilter, skillsFilter, sort, menuMode]);

  const applyQuickFilter = (filter) => {
    if (filter === "Remote") setWorkArrangementFilter("Remote");
    if (filter === "Kigali") {
      setHeroLocation("Kigali");
      setLocationFilter("Kigali");
    }
    if (filter === "Internships") setContractFilter("Internship / Traineeship");
    if (filter === "IT") {
      setHeroSearch("IT");
      setDebouncedHeroSearch("IT");
    }
    document.querySelector(".results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const clearFilters = () => {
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
    setHeroSearch("");
    setHeroLocation("");
    setDebouncedHeroSearch("");
    navigate("/");
  };

  return (
    <>
      <Hero
        searchValue={heroSearch}
        onSearchChange={setHeroSearch}
        locationValue={heroLocation}
        onLocationChange={setHeroLocation}
        onSubmit={(event) => {
          event.preventDefault();
          const nextQuery = heroSearch.trim();
          setLocationFilter(heroLocation.trim() || "All locations");
          navigate(nextQuery ? `/?q=${encodeURIComponent(nextQuery)}` : "/");
        }}
        onQuickFilter={applyQuickFilter}
        stats={{ jobs: jobs.length, companies: companyCount, addedToday: jobsAddedToday }}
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
                  <span aria-hidden="true">?</span>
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
            <button className="filter-drawer-overlay" type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />
          )}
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
                : <div className="empty-state"><MenuIcon name="search-off" className="empty-icon" /><h3>No matching opportunities</h3><p>Try another keyword or clear the selected filters.</p><button className="button button-secondary" type="button" onClick={clearFilters}>Clear filters</button></div>}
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
  const [shareError, setShareError] = useState("");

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
  const handleShare = async () => {
    setShareError("");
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
              <button className="detail-share-button" type="button" onClick={handleShare} aria-label="Share this job">
                <MenuIcon name="share" /><span>Share</span>
              </button>
            </div>
            {saveError && <p className="save-error" role="alert">{saveError}</p>}
            {shareError && <p className="save-error" role="alert">{shareError}</p>}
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
        <p className="eyebrow-small">APPLICATIONS</p>
        <h2 id="job-sources-title">Apply directly to the hiring organization</h2>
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
  const [commandOpen, setCommandOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("jobbridge-theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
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
          onOpenCommand={() => setCommandOpen(true)}
        />
        <Routes>
          <Route path="/" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/map" element={<MapPage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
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
        <CommandPalette open={commandOpen} jobs={jobs} onClose={() => setCommandOpen(false)} />
        {toastMessage && <div className="toast-message" role="status"><MenuIcon name="check-circle" />{toastMessage}</div>}
      </div>
    </div>
  );
}


