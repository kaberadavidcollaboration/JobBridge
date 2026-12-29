function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BridgeMark({ className = "" }) {
  return (
    <svg
      className={`bridge-mark ${className}`.trim()}
      viewBox="0 0 64 40"
      aria-hidden="true"
      focusable="false"
    >
      <path className="bridge-arch" d="M7 32 Q32 3 57 32" />
      <path className="bridge-supports" d="M14 25v7m12-16v16m12-16v16m12-7v7" />
      <path className="bridge-deck" d="M4 32h56" />
      <circle className="bridge-light-glow" cx="8" cy="31" r="4" />
      <circle className="bridge-light" cx="8" cy="31" r="2" />
    </svg>
  );
}

export function LoadingButton({
  busy = false,
  busyLabel = "Working…",
  disabled = false,
  children,
  ...props
}) {
  return (
    <button {...props} disabled={disabled || busy} aria-busy={busy || undefined}>
      {busy && <BridgeMark className="bridge-mark-button" />}
      <span>{busy ? busyLabel : children}</span>
    </button>
  );
}

export default function LoadProgress({
  progress,
  loaded = 0,
  total = null,
  unit = "jobs",
  label = "Loading opportunities",
  compact = false,
  result = "",
  steps = [],
  error = "",
  onRetry,
}) {
  const measured = Number.isFinite(progress) && !(progress === 0 && total === null);
  const percentage = measured ? Math.max(0, Math.min(100, progress)) : null;
  const countLabel = Number.isFinite(total)
    ? unit === "bytes"
      ? `${formatBytes(loaded)} of ${formatBytes(total)} sent`
      : `${loaded.toLocaleString()} of ${total.toLocaleString()} ${unit}`
    : Number.isFinite(loaded) && loaded > 0
      ? unit === "bytes" ? `${formatBytes(loaded)} sent` : `${loaded.toLocaleString()} ${unit} loaded`
      : "";

  return (
    <section
      className={`bridge-loader${compact ? " bridge-loader-compact" : ""}`}
      role="status"
      aria-live="polite"
      aria-busy={!error}
    >
      <div className="bridge-loader-heading">
        <BridgeMark />
        <p className="bridge-loader-step">{label}</p>
        {result && <p className="bridge-loader-result">{result}</p>}
        {measured && <strong className="bridge-loader-percent">{percentage}%</strong>}
      </div>
      <div className="bridge-loader-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
        {...(measured ? { "aria-valuenow": percentage } : {})}>
        <span className={measured ? "" : "bridge-loader-indeterminate"} style={measured ? { width: `${percentage}%` } : undefined} />
      </div>
      {countLabel && <p className="bridge-loader-count">{countLabel}</p>}
      {steps.length > 0 && (
        <ol className="bridge-loader-steps" aria-label="Loading steps">
          {steps.map((step) => (
            <li className={step.complete ? "bridge-loader-step-complete" : ""} key={step.label}>
              <span aria-hidden="true">{step.complete ? "✓" : "○"}</span>
              {step.label}
            </li>
          ))}
        </ol>
      )}
      {error && (
        <div className="bridge-loader-error">
          <p role="alert">{error}</p>
          {onRetry && <button className="button button-secondary" type="button" onClick={onRetry}>Retry</button>}
        </div>
      )}
    </section>
  );
}
