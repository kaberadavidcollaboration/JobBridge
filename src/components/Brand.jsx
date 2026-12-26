import { Link } from "react-router-dom";

export default function Brand() {
  return (
    <Link className="brand" to="/" aria-label="JobBridge home">
      <img src="/favicon.png" alt="" />
      <span className="brand-wordmark"><span>Job</span><strong>Bridge</strong></span>
    </Link>
  );
}
