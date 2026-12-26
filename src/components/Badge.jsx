export default function Badge({ children, variant = "new" }) {
  return <span className={`job-badge job-badge-${variant}`}>{children}</span>;
}
