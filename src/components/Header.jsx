import { Link, NavLink } from "react-router-dom";
import Brand from "./Brand.jsx";
import MenuIcon from "./MenuIcon.jsx";

export default function Header({ onToggleNavigation, navigationOpen, theme, onToggleTheme, isLoggedIn, onOpenCommand }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="mobile-nav-toggle" type="button" aria-label={navigationOpen ? "Close navigation" : "Open navigation"} aria-expanded={navigationOpen} aria-controls="jobbridge-sidebar" onClick={onToggleNavigation}>
          <span /><span /><span />
        </button>
        <Brand />
        <nav className="primary-nav" aria-label="Main navigation">
          <NavLink to="/" end>Discover</NavLink>
          <NavLink to="/jobs">Browse jobs</NavLink>
          <NavLink to="/internships">Internships</NavLink>
          <NavLink to="/sources">About</NavLink>
        </nav>
        <div className="header-actions">
          <button className="command-trigger" type="button" onClick={onOpenCommand} aria-label="Search jobs (Ctrl or Command plus K)">
            <MenuIcon name="search" /><span>Search</span><kbd>⌘ K</kbd>
          </button>
          <button
            className="theme-toggle"
            type="button"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            aria-pressed={theme === "dark"}
            onClick={onToggleTheme}
          >
            <MenuIcon name={theme === "dark" ? "sun" : "moon"} />
            <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"} mode</span>
          </button>
          {isLoggedIn
            ? <Link className="header-login" to="/dashboard">Dashboard</Link>
            : <Link className="header-login" to="/login">Sign in</Link>}
          <Link className="header-post-job" to={isLoggedIn ? "/dashboard" : "/login"}><MenuIcon name="plus" />Post a job</Link>
        </div>
      </div>
    </header>
  );
}
