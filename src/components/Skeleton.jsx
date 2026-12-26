export function JobCardSkeleton() {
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
