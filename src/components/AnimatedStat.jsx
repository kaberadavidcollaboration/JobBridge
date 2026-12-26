import { useEffect, useState } from "react";
import MenuIcon from "./MenuIcon.jsx";

export default function AnimatedStat({ value, label, icon }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || value < 1) {
      setDisplayValue(value);
      return undefined;
    }

    const startedAt = performance.now();
    const duration = 240;
    let frameId;
    const animate = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      setDisplayValue(Math.round(value * progress));
      if (progress < 1) frameId = window.requestAnimationFrame(animate);
    };
    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [value]);

  return (
    <div className="hero-stat">
      <span className="hero-stat-icon"><MenuIcon name={icon} /></span>
      <span className="hero-stat-value">{displayValue.toLocaleString()}</span>
      <span className="hero-stat-label">{label}</span>
    </div>
  );
}
