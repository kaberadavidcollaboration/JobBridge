import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getOrganizationName } from "../lib/job-utils.js";
import MenuIcon from "./MenuIcon.jsx";

export default function CommandPalette({ open, jobs, onClose }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) setSearch("");
  }, [open]);

  if (!open) return null;

  const term = search.trim().toLowerCase();
  const matches = [...jobs]
    .filter((job) => !term || [job.title, job.organization, job.location, job.description, job.summary]
      .some((value) => typeof value === "string" && value.toLowerCase().includes(term)))
    .sort((a, b) => new Date(b.posted_at || 0) - new Date(a.posted_at || 0))
    .slice(0, 6);

  const searchAll = (event) => {
    event.preventDefault();
    navigate(search.trim() ? `/?q=${encodeURIComponent(search.trim())}` : "/jobs");
    onClose();
  };
  const openJob = (slug) => {
    navigate(`/jobs/${slug}`);
    onClose();
  };

  return (
    <div className="command-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="command-dialog" role="dialog" aria-modal="true" aria-labelledby="command-title">
        <h2 className="visually-hidden" id="command-title">Search JobBridge</h2>
        <form className="command-search" role="search" onSubmit={searchAll}>
          <MenuIcon name="search" />
          <input
            autoFocus
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search jobs, organizations, locations..."
            aria-label="Search jobs, organizations, or locations"
          />
          <button type="button" className="command-close" onClick={onClose} aria-label="Close search"><MenuIcon name="close" /></button>
        </form>
        <div className="command-results" role="listbox" aria-label="Job suggestions">
          {matches.length ? matches.map((job) => (
            <button type="button" role="option" aria-selected="false" className="command-result" key={job.id} onClick={() => openJob(job.slug)}>
              <span className="command-result-mark">{getOrganizationName(job, "?").slice(0, 1)}</span>
              <span className="command-result-copy">
                <strong>{job.title || "Untitled role"}</strong>
                <small>{getOrganizationName(job)} · {job.location || "Location not listed"}</small>
              </span>
              <span className="command-result-arrow" aria-hidden="true">↗</span>
            </button>
          )) : <p className="command-empty">No opportunities match that search.</p>}
        </div>
        <div className="command-hint"><span>Enter to search all jobs</span><button type="button" onClick={searchAll}>View all results <span aria-hidden="true">→</span></button></div>
      </section>
    </div>
  );
}
