import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-block">
          <Brand />
          <p>Bridging talent with work that matters.</p>
        </div>
        <nav className="footer-links" aria-label="Footer navigation">
          <Link to="/jobs">Browse jobs</Link>
          <Link to="/internships">Internships</Link>
          <Link to="/saved">Saved jobs</Link>
          <Link to="/sources">About JobBridge</Link>
        </nav>
        <span className="footer-copyright">(c) {new Date().getFullYear()} JobBridge</span>
      </div>
    </footer>
  );
}
