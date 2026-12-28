export default function LoadProgress({
  progress,
  loaded = 0,
  total = null,
  label = "Loading opportunities",
}) {
  const determinate = Number.isFinite(progress);
  const percentage = determinate ? Math.max(0, Math.min(100, progress)) : null;
  const countLabel = Number.isFinite(total)
    ? `${loaded.toLocaleString()} of ${total.toLocaleString()}`
    : "";

  return (
    <div className="load-progress" role="status" aria-live="polite">
      <div className="load-progress-copy">
        <span>{label}</span>
        {countLabel && <span>{countLabel}</span>}
        {determinate && <strong>{percentage}%</strong>}
      </div>
      <div
        className={`load-progress-track${determinate ? "" : " load-progress-indeterminate"}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        {...(determinate ? { "aria-valuenow": percentage } : {})}
      >
        <span style={determinate ? { width: `${percentage}%` } : undefined} />
      </div>
    </div>
  );
}
