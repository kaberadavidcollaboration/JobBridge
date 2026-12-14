import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { createJob, deleteJob, fetchAkaziJobsNow, fetchReliefWebJobsNow, getJob, getJobs, getManagedJobs, publishAllDraftJobsNow, updateJob } from "./lib/api.js";
import { getCurrentProfile, isSupabaseConfigured, signInWithEmail, signInWithProvider, signOut, supabase } from "./lib/supabase.js";

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="JobBridge home">
      <img src="/logo.png" alt="JobBridge" />
    </Link>
  );
}

function MenuIcon({ name }) {
  const paths = {
    home: <><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/><path d="M9.5 19v-6h5v6"/></>,
    internship: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>,
    graduate: <><path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 11v5c2.7 2 7.3 2 10 0v-5M21 9v6"/></>,
    saved: <><path d="M6 3h12v18l-6-4-6 4V3Z"/></>,
    sources: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z"/></>,
    login: <><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 3.4-6.3 8-6.3s7.2 2.1 8 6.3"/></>,
    jobs: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/></>,
    collapse: <path d="m15 18-6-6 6-6"/>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
  };
  return <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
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
          <button className="sidebar-mobile-close" type="button" aria-label="Close navigation" onClick={onMobileClose}>×</button>
        </div>
        <Link className="sidebar-post-link" to={isLoggedIn ? "/dashboard" : "/login"} onClick={onMobileClose}><span aria-hidden="true">＋</span><span className="sidebar-label">{isLoggedIn ? "Dashboard" : "For Employers"}</span></Link>
        <nav className="sidebar-nav" aria-label="Explore JobBridge">
          <p className="sidebar-section-label">EXPLORE</p>
          <NavLink to="/" end title="Home" onClick={onMobileClose}><MenuIcon name="home" /><span className="sidebar-label">Home</span></NavLink>
          <NavLink to="/internships" title="Internships" onClick={onMobileClose}><MenuIcon name="internship" /><span className="sidebar-label">Internships</span></NavLink>
          <NavLink to="/jobs" title="Jobs" onClick={onMobileClose}><MenuIcon name="jobs" /><span className="sidebar-label">Jobs</span></NavLink>
          <NavLink to="/graduate-jobs" title="Graduate Jobs" onClick={onMobileClose}><MenuIcon name="graduate" /><span className="sidebar-label">Graduate Jobs</span></NavLink>
          <NavLink to="/saved" title="Saved Jobs" onClick={onMobileClose}><MenuIcon name="saved" /><span className="sidebar-label">Saved Jobs</span></NavLink>
          <NavLink to="/dashboard" title="Dashboard" onClick={onMobileClose}><MenuIcon name="jobs" /><span className="sidebar-label">Dashboard</span></NavLink>
          <NavLink to="/sources" title="How it works" onClick={onMobileClose}><MenuIcon name="sources" /><span className="sidebar-label">How it works</span></NavLink>
        </nav>
        <div className="sidebar-promo">
          <span className="sidebar-promo-mark" aria-hidden="true">✦</span>
          <div className="sidebar-label"><strong>Find work that matters</strong><p>Verified opportunities around the world.</p></div>
        </div>
        {isLoggedIn
          ? <SignOutButton className="sidebar-login-link sidebar-signout" onMobileClose={onMobileClose} />
          : <Link className="sidebar-login-link" to="/login" onClick={onMobileClose}><MenuIcon name="login" /><span className="sidebar-label">Log in</span></Link>}
      </aside>
    </>
  );
}

function Header({ onOpenNavigation, navigationOpen, theme, onToggleTheme, isLoggedIn }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");
  useEffect(() => setSearchText(searchParams.get("q") || ""), [searchParams]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="mobile-nav-toggle" type="button" aria-label={navigationOpen ? "Navigation open" : "Open navigation"} aria-expanded={navigationOpen} aria-controls="jobbridge-sidebar" onClick={onOpenNavigation}>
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
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
            <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          {isLoggedIn
            ? <Link className="header-login" to="/dashboard"><MenuIcon name="jobs" />Dashboard</Link>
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

function SourceAttribution({ job }) {
  const sourceLabel = /^reliefweb(?:\s+(?:rss|api))?$/i.test(job.source_name)
    ? "ReliefWeb"
    : job.source_name;
  const label = `Source: ${sourceLabel}`;
  if (!job.source_url) return <span className="source-attribution">{label}</span>;
  return (
    <a
      className="source-attribution"
      href={job.source_url}
      target="_blank"
      rel="noopener noreferrer"
      title={`View original listing on ${sourceLabel}`}
    >
      {label}<span aria-hidden="true">↗</span>
    </a>
  );
}

function getSavedJobs() {
  try {
    return JSON.parse(localStorage.getItem("jobbridge-saved-jobs") || "[]");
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
      Apply on Official Portal <span aria-hidden="true">↗</span>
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
  const toggleSaved = () => {
    const next = saveJob(job);
    setSaved(next.includes(job.slug));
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
          {saved ? "★" : "☆"}
        </button>
      </div>
      <div className="job-meta">
        <span><span aria-hidden="true">⌖</span> {job.location}</span>
        <span><span aria-hidden="true">◷</span> {job.contract_type}</span>
        <span><span aria-hidden="true">◷</span> Posted {formatDate(job.posted_at, { day: "numeric", month: "short" })}</span>
      </div>
      <p className="job-summary">{job.summary}</p>
      <div className="job-card-footer">
        <div className="card-footer-info">
          <SourceAttribution job={job} />
          <span className={`deadline ${isExpired(job) ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</span>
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

function FilterPanel({ organization, setOrganization, contract, setContract, organizations, jobs }) {
  return (
    <aside className="filter-panel" aria-label="Job filters">
      <div className="filter-heading">
        <h2>Filters</h2>
        <span className="filter-icon" aria-hidden="true">☷</span>
      </div>
      <label className="filter-label" htmlFor="organization-filter">Organization</label>
      <select id="organization-filter" value={organization} onChange={(event) => setOrganization(event.target.value)}>
        <option value="">All organizations</option>
        {organizations.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
      <label className="filter-label" htmlFor="contract-filter">Contract type</label>
      <select id="contract-filter" value={contract} onChange={(event) => setContract(event.target.value)}>
        <option value="">All contract types</option>
        {[...new Set(jobs.map((job) => job.contract_type))].map((type) =>
          <option key={type} value={type}>{type}</option>,
        )}
      </select>
      <div className="filter-note">
        <span className="shield-icon" aria-hidden="true">✓</span>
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

function HomePage({ jobs, loading, jobsError, menuMode = "home" }) {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const [location, setLocation] = useState("All locations");
  const [organization, setOrganization] = useState("");
  const [contract, setContract] = useState("");
  const [sort, setSort] = useState("newest");
  const organizations = [...new Set(jobs.map((job) => job.organization))].sort();
  const locations = ["All locations", ...new Set(jobs.map((job) => job.location_type).filter(Boolean))];
  const visibleJobs = useMemo(() => {
    const search = query.trim().toLowerCase();
    return jobs
      .filter((job) => {
        const matchesMenu = menuMode === "internships"
          ? job.contract_type === "Internship"
          : menuMode === "graduate"
            ? job.contract_type === "Graduate"
            : true;
        const matchesSearch = !search || [job.title, job.organization, job.category, job.summary]
          .some((value) => value.toLowerCase().includes(search));
        const matchesLocation = location === "All locations" || job.location_type === location;
        return matchesMenu && matchesSearch && matchesLocation &&
          (!organization || job.organization === organization) &&
          (!contract || job.contract_type === contract) && !isExpired(job);
      })
      .sort((a, b) => sort === "closing"
        ? new Date(a.deadline_at || "9999-12-31") - new Date(b.deadline_at || "9999-12-31")
        : new Date(b.posted_at) - new Date(a.posted_at));
  }, [jobs, query, location, organization, contract, sort, menuMode]);

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <p className="eyebrow"><span className="eyebrow-star">✦</span> YOUR NEXT OPPORTUNITY STARTS HERE</p>
          <h1>Good work.<br /><span>Anywhere.</span></h1>
          <p className="hero-copy">Discover meaningful opportunities with trusted organizations around the world.</p>
        </div>
      </section>

      <main className="page-shell">
        <JobBrowseNav />
        <div className="location-strip" aria-label="Filter by location">
          {locations.map((item) => (
            <button
              className={`location-pill ${location === item ? "location-pill-active" : ""}`}
              key={item}
              type="button"
              onClick={() => setLocation(item)}
              aria-pressed={location === item}
            >{item}</button>
          ))}
        </div>
        <div className="board-layout">
          <FilterPanel
            organization={organization}
            setOrganization={setOrganization}
            contract={contract}
            setContract={setContract}
            organizations={organizations}
            jobs={jobs}
          />
          <section className="results" aria-labelledby="results-title">
            <div className="results-heading">
              <div>
                <p className="eyebrow-small">OPPORTUNITIES AROUND THE WORLD</p>
                <h2 id="results-title">
                  {menuMode === "internships" ? "Internship opportunities" : menuMode === "graduate" ? "Graduate opportunities" : "Find your next role"}
                </h2>
                <p className="result-count">
                  {loading ? "Loading opportunities…" : `${visibleJobs.length} open ${visibleJobs.length === 1 ? "position" : "positions"}`}
                </p>
              </div>
              <label className="sort-control">Sort by
                <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort jobs">
                  <option value="newest">Newest</option>
                  <option value="closing">Closing soon</option>
                </select>
              </label>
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
                : <div className="empty-state"><span aria-hidden="true">⌕</span><h3>No matching opportunities</h3><p>Try a different keyword or clear one of your filters.</p></div>}
            </div>
            <p className="demo-disclaimer">Check the employer portal for current openings and full details.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

function JobDetailPage() {
  const { slug } = useParams();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [jobError, setJobError] = useState("");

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
    return <main className="not-found"><p className="api-message" role="status">Loading opportunity…</p></main>;
  }
  if (jobError) {
    return <main className="not-found"><p className="eyebrow-small">UNABLE TO LOAD OPPORTUNITY</p><p role="alert">{jobError}</p><Link className="button button-primary" to="/">Back to jobs</Link></main>;
  }
  if (!job) {
    return <main className="not-found"><p className="eyebrow-small">OPPORTUNITY NOT FOUND</p><h1>This job may have moved.</h1><p>Browse current opportunities to find another role.</p><Link className="button button-primary" to="/">Back to jobs</Link></main>;
  }
  const expired = isExpired(job);
  return (
    <>
      <main className="detail-shell">
        <Link className="back-link" to="/">← <span>All opportunities</span></Link>
        {expired && <div className="expired-banner" role="status">This opportunity has passed its listed deadline. Check the employer portal for updates.</div>}
        <div className="detail-grid">
          <article className="detail-main">
            <div className="detail-org-row">
              <OrganizationImage job={job} large />
              <div><p className="organization-name">{job.organization}</p><SourceAttribution job={job} /></div>
            </div>
            <h1>{job.title}</h1>
            <div className="detail-meta">
              <span>⌖ &nbsp;{job.location}</span><span>◷ &nbsp;{job.contract_type}</span><span>Posted {formatDate(job.posted_at)}</span>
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
              <ul>{job.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
            <section className="detail-section">
              <h2>Qualifications</h2>
              <ul>{job.qualifications.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
            <div className="detail-attribution">
              <span className="shield-icon" aria-hidden="true">✓</span>
              <p><strong>Apply directly with the employer.</strong><br />JobBridge shares opportunity details and links you to the official application portal.</p>
            </div>
          </article>
          <aside className="detail-sidebar">
            <div className="summary-panel">
              <p className="eyebrow-small">ROLE SUMMARY</p>
              <dl>
                <div><dt>Location</dt><dd>{job.location}</dd></div>
                <div><dt>Contract</dt><dd>{job.contract_type}</dd></div>
                <div><dt>Category</dt><dd>{job.category}</dd></div>
                <div><dt>Posted</dt><dd>{formatDate(job.posted_at)}</dd></div>
                <div><dt>Deadline</dt><dd className={expired ? "deadline-expired" : "deadline"}>{formatDate(job.deadline_at)}</dd></div>
              </dl>
              <p className={`deadline-status ${expired ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</p>
              <ApplyLink job={job} />
              <a className="source-link" href={job.source_url} target="_blank" rel="noopener noreferrer">View Original Source <span aria-hidden="true">↗</span></a>
              <p className="external-note">You’ll continue to the employer’s website to apply.</p>
            </div>
          </aside>
        </div>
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
        <span>© {new Date().getFullYear()} JobBridge</span>
      </div>
    </footer>
  );
}

function SourcesPage() {
  return (
    <main className="not-found sources-page">
      <p className="eyebrow-small">HOW JOBBRIDGE WORKS</p>
      <h1>Clear sources. Direct applications.</h1>
      <p>JobBridge helps you discover opportunities, then sends you to the hiring organization’s official portal to apply. Listings include source attribution and deadline information.</p>
      <section className="source-directory" aria-labelledby="devex-source-title">
        <p className="eyebrow-small">PARTNER JOB BOARDS</p>
        <h2 id="devex-source-title">Explore Devex opportunities</h2>
        <p>Browse development-sector roles on Devex. Check the original employer listing for current details and apply directly through its official portal.</p>
        <a className="button button-primary" href="https://www.devex.com/jobs" target="_blank" rel="noopener noreferrer">
          Visit Devex jobs <span aria-hidden="true">↗</span>
        </a>
      </section>
      <Link className="button button-secondary sources-browse-link" to="/">Browse JobBridge opportunities</Link>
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
    {
      id: "google",
      name: "Google",
      logo: "https://d8it4huxumps7.cloudfront.net/uploads/images/google-logo-icon.webp",
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      logo: "https://d8it4huxumps7.cloudfront.net/uploads/images/664ecbbb1335e_linkedin_fav.png",
    },
    {
      id: "microsoft",
      name: "Microsoft",
      logo: "https://d8it4huxumps7.cloudfront.net/uploads/images/69099ee004fa4_microsoft_logo.png?d=50x50",
    },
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
    return <main className="login-shell"><p className="api-message" role="status">Checking your sign-in…</p></main>;
  }

  if (hasSession) {
    return (
      <main className="login-shell">
        <section className="login-card" aria-labelledby="already-signed-in-title">
          <p className="eyebrow-small">ACCOUNT ACTIVE</p>
          <h1 id="already-signed-in-title">You’re already signed in</h1>
          <p className="login-copy">{authNotice || "Your JobBridge account is active."}</p>
          <Link className="button button-primary dashboard-button" to="/dashboard">Open dashboard</Link>
          <SignOutButton className="button button-secondary dashboard-button" />
        </section>
      </main>
    );
  }

  return (
    <main className="login-shell">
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
              <img src={provider.logo} alt="" />
              <span>{pendingProvider === provider.id ? "Opening sign-in…" : `Continue with ${provider.name}`}</span>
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
            <button type="button" onClick={() => setAuthNotice("Password recovery is not available yet.")}>Forgot password?</button>
          </div>
          <button className="button button-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Continue with Email"}
          </button>
        </form>
        {authNotice && <p className="login-notice" role="status">{authNotice}</p>}
        <p className="login-signup">Accounts are created by invitation through JobBridge administrators.</p>
      </section>
    </main>
  );
}

function SavedPage({ jobs, loading, jobsError }) {
  const [savedSlugs] = useState(getSavedJobs);
  const savedJobs = jobs.filter((job) => savedSlugs.includes(job.slug));

  return (
    <main className="saved-shell">
      <div className="saved-heading">
        <p className="eyebrow-small">YOUR SHORTLIST</p>
        <h1>Saved jobs</h1>
        <p>{savedJobs.length} saved {savedJobs.length === 1 ? "opportunity" : "opportunities"}</p>
      </div>
      {loading ? (
        <p className="api-message" role="status">Loading saved opportunities…</p>
      ) : jobsError ? (
        <p className="api-message" role="alert">Could not load saved opportunities: {jobsError}</p>
      ) : savedJobs.length ? (
        <div className="saved-grid">
          {savedJobs.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
      ) : (
        <div className="empty-state">
          <span aria-hidden="true">☆</span>
          <h3>No saved jobs yet</h3>
          <p>Use the star on an opportunity to keep it here for later.</p>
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
  contract_type: "",
  category: "",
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
    responsibilities: (job.responsibilities || []).join("\n"),
    qualifications: (job.qualifications || []).join("\n"),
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
        <article className="dashboard-stat"><span>Openings loaded</span><strong>{jobsLoading ? "…" : jobs.length}</strong><Link to="/jobs">Browse opportunities</Link></article>
        <article className="dashboard-stat"><span>Account type</span><strong>Candidate</strong><span className="dashboard-stat-detail">{user.email}</span></article>
      </section>
      <section className="dashboard-panel" aria-labelledby="candidate-saved-title">
        <div className="dashboard-list-heading">
          <h2 id="candidate-saved-title">Saved opportunities</h2>
          <Link className="text-link" to="/saved">Manage saved jobs</Link>
        </div>
        {jobsLoading ? (
          <p className="api-message" role="status">Loading saved opportunities…</p>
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
  const [saving, setSaving] = useState(false);
  const [fetchingJobs, setFetchingJobs] = useState(false);
  const [fetchingAkaziJobs, setFetchingAkaziJobs] = useState(false);
  const [publishingJobs, setPublishingJobs] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const isAdmin = user?.role === "admin";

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
    setForm((current) => ({ ...current, [name]: value }));
  };

  const resetForm = () => {
    setForm(emptyJobForm);
    setEditingSlug("");
    setFormError("");
    setNotice("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setNotice("");
    const payload = {
      title: form.title,
      organization: form.organization,
      location: form.location,
      location_type: form.location_type,
      contract_type: form.contract_type,
      category: form.category,
      summary: form.summary,
      description: form.description,
      image_url: form.image_url.trim() || null,
      official_apply_url: form.official_apply_url,
      source_name: form.source_name.trim() || "Employer submission",
      source_url: form.source_url.trim() || null,
      deadline_at: form.deadline_at || null,
      responsibilities: form.responsibilities.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
      qualifications: form.qualifications.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
      ...(isAdmin ? { status: form.status } : {}),
    };

    try {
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
      setSaving(false);
    }
  };

  const handleDelete = async (job) => {
    if (!window.confirm(`Delete "${job.title}"? This cannot be undone.`)) return;
    setNotice("");
    setDashboardError("");
    try {
      await deleteJob(job.slug);
      setManagedJobs((current) => current.filter((item) => item.slug !== job.slug));
      if (editingSlug === job.slug) resetForm();
      setNotice("Job listing deleted.");
    } catch (error) {
      setDashboardError(error.message);
    }
  };

  const handleFetchJobsNow = async () => {
    setFetchingJobs(true);
    setDashboardError("");
    setNotice("");
    try {
      const result = await fetchReliefWebJobsNow();
      const refreshedJobs = await getManagedJobs();
      setManagedJobs(refreshedJobs);
      setNotice(`ReliefWeb RSS fetch complete: ${result.imported} imported or updated; ${result.skipped} skipped; ${result.imagesFound} image${result.imagesFound === 1 ? "" : "s"} found.`);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setFetchingJobs(false);
    }
  };

  const handleFetchAkaziJobsNow = async () => {
    setFetchingAkaziJobs(true);
    setDashboardError("");
    setNotice("");
    try {
      const result = await fetchAkaziJobsNow();
      const refreshedJobs = await getManagedJobs();
      setManagedJobs(refreshedJobs);
      setNotice(`Akazi Rwanda fetch complete: ${result.imported} imported or updated; ${result.skipped} duplicates or invalid listings skipped.`);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setFetchingAkaziJobs(false);
    }
  };

  const handlePublishAllDrafts = async () => {
    const eligibleDrafts = managedJobs.filter((job) =>
      job.status === "draft" && !isExpired(job),
    ).length;
    if (!eligibleDrafts) {
      setNotice("There are no unexpired draft listings to publish.");
      return;
    }
    if (!window.confirm(`Publish all ${eligibleDrafts} unexpired draft listings across every source?`)) return;

    setPublishingJobs(true);
    setDashboardError("");
    setNotice("");
    try {
      const result = await publishAllDraftJobsNow();
      setManagedJobs(await getManagedJobs());
      setNotice(`${result.published} draft listing${result.published === 1 ? "" : "s"} published.`);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setPublishingJobs(false);
    }
  };

  if (loading) {
    return <main className="dashboard-shell"><p className="api-message" role="status">Loading your dashboard…</p></main>;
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
          <p className="dashboard-copy">Signed in as {user.email} · {user.role}</p>
        </div>
        {isAdmin && (
          <div className="dashboard-ingest-actions">
            <button className="button button-primary dashboard-button" type="button" onClick={handleFetchJobsNow} disabled={fetchingJobs}>
              {fetchingJobs ? "Fetching ReliefWeb RSS…" : "Fetch ReliefWeb RSS jobs"}
            </button>
            <button className="button button-secondary dashboard-button" type="button" onClick={handleFetchAkaziJobsNow} disabled={fetchingAkaziJobs}>
              {fetchingAkaziJobs ? "Fetching Akazi jobs…" : "Fetch Akazi Rwanda jobs"}
            </button>
            <button className="button button-secondary dashboard-button" type="button" onClick={handlePublishAllDrafts} disabled={publishingJobs || fetchingJobs || fetchingAkaziJobs}>
              {publishingJobs ? "Publishing drafts…" : "Publish all drafts"}
            </button>
          </div>
        )}
      </div>
      {dashboardError && <p className="dashboard-message dashboard-message-error" role="alert">{dashboardError}</p>}
      {notice && <p className="dashboard-message" role="status">{notice}</p>}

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
          <label className="dashboard-form-wide">Image URL<input name="image_url" type="url" value={form.image_url || ""} onChange={updateForm} placeholder="https://…" /></label>
          <label>Responsibilities<textarea name="responsibilities" value={form.responsibilities} onChange={updateForm} rows="4" placeholder="One item per line" /></label>
          <label>Qualifications<textarea name="qualifications" value={form.qualifications} onChange={updateForm} rows="4" placeholder="One item per line" /></label>
          {isAdmin && (
            <label>Status
              <select name="status" value={form.status} onChange={updateForm}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="closed">Closed</option>
              </select>
            </label>
          )}
          {formError && <p className="dashboard-message dashboard-message-error dashboard-form-wide" role="alert">{formError}</p>}
          <div className="dashboard-form-actions dashboard-form-wide">
            <button className="button button-primary dashboard-button" type="submit" disabled={saving}>{saving ? "Saving…" : editingSlug ? "Save changes" : "Create listing"}</button>
            {editingSlug && <button className="button button-secondary" type="button" onClick={resetForm}>Cancel edit</button>}
          </div>
        </form>
      </section>

      <section className="dashboard-panel" aria-labelledby="managed-jobs-title">
        <div className="dashboard-list-heading">
          <h2 id="managed-jobs-title">{isAdmin ? "All job listings" : "Your submissions"}</h2>
          <span>{managedJobs.length} shown</span>
        </div>
        {managedJobs.length ? (
          <div className="dashboard-job-list">
            {managedJobs.map((job) => (
              <article className="dashboard-job" key={job.id}>
                <div>
                  <h3>{job.title}</h3>
                  <p>{job.organization} · {job.location}</p>
                </div>
                <span className={`dashboard-status dashboard-status-${job.status}`}>{job.status}</span>
                <div className="dashboard-job-actions">
                  {canEditJob(job) && <button className="text-link" type="button" onClick={() => {
                    setForm(jobToForm(job));
                    setEditingSlug(job.slug);
                    setFormError("");
                    setNotice("");
                  }}>Edit</button>}
                  {canEditJob(job) && <button className="text-link dashboard-delete" type="button" onClick={() => handleDelete(job)}>Delete</button>}
                  {!canEditJob(job) && <span className="dashboard-readonly">Only draft listings can be changed.</span>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state dashboard-empty"><h3>No listings yet</h3><p>Create your first listing using the form above.</p></div>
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
          onOpenNavigation={() => setMobileSidebarOpen(true)}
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
          <Route path="/jobs/:slug" element={<JobDetailPage />} />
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
