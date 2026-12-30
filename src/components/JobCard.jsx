import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deadlineLabel, formatRelativeDate, formatSalary, getCardDescription, getOrganizationName, getSavedJobs, isExpired, isNewPosted, saveJob } from "../lib/job-utils.js";
import Badge from "./Badge.jsx";
import MenuIcon from "./MenuIcon.jsx";

export function ApplyLink({ job, className = "button button-primary" }) {
  const target = job.official_apply_url;
  if (!target || isExpired(job)) {
    return <span className={`${className} button-disabled`} aria-disabled="true">
      {isExpired(job) ? "Applications closed" : "Application link unavailable"}
    </span>;
  }
  return (
    <a className={className} href={target} target="_blank" rel="noopener noreferrer">
      Apply now <MenuIcon name="external" />
    </a>
  );
}

export function OrganizationImage({ job, large = false }) {
  const [failed, setFailed] = useState(false);
  const markClass = `organization-mark${large ? " organization-mark-large" : ""}`;
  if (typeof job.image_url === "string" && job.image_url && !failed) {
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
  return <div className={markClass} aria-hidden="true">{getOrganizationName(job, "?").slice(0, 1)}</div>;
}

export default function JobCard({ job }) {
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
          <p className="organization-name">{getOrganizationName(job)}</p>
          <div className="job-title-row">
            <h2><Link to={`/jobs/${job.slug}`}>{job.title || "Untitled opportunity"}</Link></h2>
            {isNewPosted(job) && <Badge>NEW</Badge>}
          </div>
        </div>
        <button
          className={`save-button ${saved ? "save-button-active" : ""}`}
          type="button"
          aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
          aria-pressed={saved}
          title={saved ? "Remove saved job" : "Save job"}
          onClick={toggleSaved}
        >
          <MenuIcon name="heart" />
        </button>
      </div>
      {saveError && (
        <p className="save-error" role="alert">
          {saveError} <button className="text-link" type="button" onClick={toggleSaved}>Retry</button>
        </p>
      )}
      <div className="job-meta">
        <span><MenuIcon name="map-pin" /> {job.location || "Location not listed"}</span>
        <span><MenuIcon name="briefcase" /> {job.contract_type || "Type not listed"}</span>
        {job.employment_schedule && job.employment_schedule !== "not specified" && (
          <span>{job.employment_schedule}</span>
        )}
        <span><MenuIcon name="calendar" /> Posted {formatRelativeDate(job.posted_at)}</span>
      </div>
      <div className="job-tags">
        {job.category && job.category !== "General" && job.category !== job.job_function_primary && !(job.sectors || []).includes(job.category) && (
          <span className="job-tag">{job.category}</span>
        )}
        {job.job_function_primary && <span className="job-tag">{job.job_function_primary}</span>}
        {(Array.isArray(job.sectors) && job.sectors[0]) && <span className="job-tag">{job.sectors[0]}</span>}
        {job.seniority_level && <span className="job-tag">{job.seniority_level}</span>}
        {job.work_arrangement && job.work_arrangement !== "Not specified" && <span className="job-tag">{job.work_arrangement}</span>}
        {formatSalary(job) && <span className="job-tag job-tag-salary">{formatSalary(job)}</span>}
        {Array.isArray(job.skills) && job.skills.slice(0, 2).map((skill, idx) => <span key={idx} className="job-tag">{skill}</span>)}
      </div>
      <p className="job-summary job-card-description">{getCardDescription(job)}</p>
      <div className="job-card-footer">
        <div className="card-footer-info">
          <span className={`deadline ${isExpired(job) ? "deadline-expired" : ""}`}>{deadlineLabel(job)}</span>
          {job.source_name && <span className="source-attribution">Source: {job.source_name}</span>}
          {job.source_url && job.source_url !== job.official_apply_url && (
            <a className="text-link" href={job.source_url} target="_blank" rel="noopener noreferrer">
              Original listing <MenuIcon name="external" />
            </a>
          )}
        </div>
        <div className="job-card-actions">
          <Link className="button button-secondary" to={`/jobs/${job.slug}`}>View job</Link>
          <ApplyLink job={job} />
          <Link className="job-card-arrow" to={`/jobs/${job.slug}`} aria-label={`View ${job.title || "job"} details`}>↗</Link>
        </div>
      </div>
    </article>
  );
}

