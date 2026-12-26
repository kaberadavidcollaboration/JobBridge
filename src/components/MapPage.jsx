import { useState } from "react";
import { Link } from "react-router-dom";
import RwandaMap from "./RwandaMap.jsx";
import MenuIcon from "./MenuIcon.jsx";
import { getOrganizationName } from "../lib/job-utils.js";

export default function MapPage({ jobs = [], loading = false, jobsError = "" }) {
  const [highlightedJobId, setHighlightedJobId] = useState(null);

  if (loading) {
    return (
      <main className="map-shell">
        <div className="map-header">
          <MenuIcon name="map-pin" className="map-header-icon" />
          <div>
            <p className="eyebrow-small">JOBS IN RWANDA</p>
            <h1>Rwanda Job Map</h1>
          </div>
        </div>
        <p className="api-message" role="status">Loading map and opportunities...</p>
      </main>
    );
  }

  if (jobsError) {
    return (
      <main className="map-shell">
        <div className="map-header">
          <MenuIcon name="map-pin" className="map-header-icon" />
          <div>
            <p className="eyebrow-small">JOBS IN RWANDA</p>
            <h1>Rwanda Job Map</h1>
          </div>
        </div>
        <p className="api-message" role="alert">Could not load opportunities: {jobsError}</p>
      </main>
    );
  }

  const rwandaJobs = jobs.filter((job) => job.country_code === "RW" || job.city === "Kigali" || job.location?.toLowerCase().includes("rwanda"));

  return (
    <main className="map-shell">
      <div className="map-header">
        <Link to="/" className="map-back">
          <MenuIcon name="collapse" /> All opportunities
        </Link>
        <div>
          <p className="eyebrow-small">JOBS IN RWANDA</p>
          <h1>Rwanda Job Map</h1>
          <p className="map-welcome">Hello Rwanda 🇷🇼 — discover opportunities near you</p>
          <p className="map-subtitle">
            {rwandaJobs.length} opportunity{rwandaJobs.length !== 1 ? "s" : ""} mapped across Rwanda
          </p>
        </div>
      </div>

      <div className="map-body">
        <RwandaMap jobs={rwandaJobs} highlightedJobId={highlightedJobId} />

        <aside className="map-job-list">
          <div className="map-job-list-header">
            <h2>Opportunities on the map</h2>
            <p>{rwandaJobs.length} open position{rwandaJobs.length !== 1 ? "s" : ""}</p>
          </div>
          <div className="map-job-list-items">
            {rwandaJobs.length ? (
              rwandaJobs.map((job) => (
                <button
                  key={job.id}
                  className={`map-job-list-item ${highlightedJobId === job.id ? "map-job-list-item-active" : ""}`}
                  type="button"
                  onClick={() => setHighlightedJobId(highlightedJobId === job.id ? null : job.id)}
                >
                  <div className="map-job-list-item-info">
                    <div className="map-job-list-item-title">{job.title || "Untitled opportunity"}</div>
                    <div className="map-job-list-item-org">{getOrganizationName(job)}</div>
                    <div className="map-job-list-item-meta">
                      <span>📍 {job.location || "Location not listed"}</span>
                      <span>•</span>
                      <span>{job.contract_type || "Not specified"}</span>
                    </div>
                  </div>
                  <span className="map-job-list-item-arrow">→</span>
                </button>
              ))
            ) : (
              <div className="map-empty">
                <p>No jobs found in Rwanda at the moment.</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      <p className="map-disclaimer">
        Map data © OpenStreetMap contributors. Always confirm the role, deadline, and application
        process on the official employer or source portal.
      </p>
    </main>
  );
}