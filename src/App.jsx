import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getCurrentUser, getJob, getJobs } from "./lib/api.js";
import { isSupabaseConfigured, signInWithEmail, signInWithProvider, supabase } from "./lib/supabase.js";

const locations = ["All Rwanda", "Kigali", "Field / Districts", "Remote"];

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
  };
  return <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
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
        <Link className="sidebar-post-link" to="/login" onClick={onMobileClose}><span aria-hidden="true">＋</span><span className="sidebar-label">For Employers</span></Link>
        <nav className="sidebar-nav" aria-label="Explore JobBridge">
          <p className="sidebar-section-label">EXPLORE</p>
          <NavLink to="/" end title="Home" onClick={onMobileClose}><MenuIcon name="home" /><span className="sidebar-label">Home</span></NavLink>
          <NavLink to="/internships" title="Internships" onClick={onMobileClose}><MenuIcon name="internship" /><span className="sidebar-label">Internships</span></NavLink>
          <NavLink to="/jobs" title="Jobs" onClick={onMobileClose}><MenuIcon name="jobs" /><span className="sidebar-label">Jobs</span></NavLink>
          <NavLink to="/graduate-jobs" title="Graduate Jobs" onClick={onMobileClose}><MenuIcon name="graduate" /><span className="sidebar-label">Graduate Jobs</span></NavLink>
          <NavLink to="/saved" title="Saved Jobs" onClick={onMobileClose}><MenuIcon name="saved" /><span className="sidebar-label">Saved Jobs</span></NavLink>
          <NavLink to="/sources" title="How it works" onClick={onMobileClose}><MenuIcon name="sources" /><span className="sidebar-label">How it works</span></NavLink>
        </nav>
        <div className="sidebar-promo">
          <span className="sidebar-promo-mark" aria-hidden="true">✦</span>
          <div className="sidebar-label"><strong>Find work that matters</strong><p>Verified opportunities across Rwanda.</p></div>
        </div>
        <Link className="sidebar-login-link" to="/login" onClick={onMobileClose}><MenuIcon name="login" /><span className="sidebar-label">Log in</span></Link>
      </aside>
    </>
  );
}

function Header({ onOpenNavigation, navigationOpen, theme, onToggleTheme }) {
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
          <Link className="employer-link" to="/login">For Employers</Link>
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
          <Link className="header-login" to="/login"><MenuIcon name="login" />Log in</Link>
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

function SourceTag({ children }) {
  return <span className="source-tag"><span className="source-check">✓</span>{children}</span>;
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

function JobCard({ job }) {
  const [saved, setSaved] = useState(() => getSavedJobs().includes(job.slug));
  const toggleSaved = () => {
    const next = saveJob(job);
    setSaved(next.includes(job.slug));
  };
  return (
    <article className="job-card">
      <div className="job-card-top">
        <div className="organization-mark" aria-hidden="true">{job.organization.slice(0, 1)}</div>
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
          <SourceTag>{job.source_name}</SourceTag>
          <span className={`deadline ${isExpired(job) ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</span>
        </div>
        <Link className="text-link" to={`/jobs/${job.slug}`}>View details <span aria-hidden="true">→</span></Link>
      </div>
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

function HomePage({ jobs, loading, jobsError, menuMode = "home" }) {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const [location, setLocation] = useState("All Rwanda");
  const [organization, setOrganization] = useState("");
  const [contract, setContract] = useState("");
  const [sort, setSort] = useState("newest");
  const organizations = [...new Set(jobs.map((job) => job.organization))].sort();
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
        const matchesLocation = location === "All Rwanda" || job.location_type === location;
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
          <h1>Good work.<br /><span>Closer to home.</span></h1>
          <p className="hero-copy">Discover meaningful opportunities with trusted organizations in Rwanda.</p>
        </div>
      </section>

      <main className="page-shell">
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
                <p className="eyebrow-small">OPPORTUNITIES ACROSS RWANDA</p>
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
                ? <p className="api-message" role="status">Loading opportunities…</p>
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
              <div className="organization-mark organization-mark-large" aria-hidden="true">{job.organization.slice(0, 1)}</div>
              <div><p className="organization-name">{job.organization}</p><SourceTag>{job.source_name}</SourceTag></div>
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
        <p>Connecting Rwanda to meaningful work.</p>
        <span>© {new Date().getFullYear()} JobBridge</span>
      </div>
    </footer>
  );
}

function SourcesPage() {
  return <main className="not-found"><p className="eyebrow-small">HOW JOBBRIDGE WORKS</p><h1>Clear sources. Direct applications.</h1><p>JobBridge helps you discover opportunities, then sends you to the hiring organization’s official portal to apply. Listings include source attribution and deadline information.</p><Link className="button button-primary" to="/">Browse opportunities</Link></main>;
}

function LoginPage() {
  const [authNotice, setAuthNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingProvider, setPendingProvider] = useState("");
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

  useEffect(() => {
    let active = true;
    if (!supabase) return undefined;

    supabase.auth.getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) throw error;
        if (!data.session) return;
        const user = await getCurrentUser();
        if (active) setAuthNotice(`Signed in as ${user.email} (${user.role}).`);
      })
      .catch((error) => {
        if (active) setAuthNotice(`Sign-in session check failed: ${error.message}`);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleProviderSignIn = async (provider) => {
    if (!isSupabaseConfigured) {
      setAuthNotice("Supabase sign-in is not configured. Set the VITE_SUPABASE_* variables and restart the frontend.");
      return;
    }

    setPendingProvider(provider.id);
    setAuthNotice("");
    try {
      await signInWithProvider(provider.id);
    } catch (error) {
      setAuthNotice(`${provider.name} sign-in could not be started: ${error.message}`);
      setPendingProvider("");
    }
  };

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
              <span>{pendingProvider === provider.id ? "Redirecting…" : `Continue with ${provider.name}`}</span>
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
            try {
              const user = await getCurrentUser();
              setAuthNotice(`Signed in as ${user.email} (${user.role}).`);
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

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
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
      />
      <div className="app-content">
        <Header
          onOpenNavigation={() => setMobileSidebarOpen(true)}
          navigationOpen={mobileSidebarOpen}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
        />
        <Routes>
          <Route path="/" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/internships" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} menuMode="internships" />} />
          <Route path="/graduate-jobs" element={<HomePage jobs={jobs} loading={jobsLoading} jobsError={jobsError} menuMode="graduate" />} />
          <Route path="/jobs/:slug" element={<JobDetailPage />} />
          <Route path="/saved" element={<SavedPage jobs={jobs} loading={jobsLoading} jobsError={jobsError} />} />
          <Route path="/sources" element={<SourcesPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<main className="not-found"><h1>Page not found</h1><Link className="button button-primary" to="/">Back to jobs</Link></main>} />
        </Routes>
      </div>
    </div>
  );
}
