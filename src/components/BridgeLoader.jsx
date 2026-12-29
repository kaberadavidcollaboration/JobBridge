"use client";
import { useEffect, useRef, useState } from "react";

/*
  <BridgeLoader
    done={boolean}          true when the data is ready
    progress={0-100}        optional, pass only REAL progress
    message="Fetching jobs" what is loading
    error={string}          optional
    onRetry={fn}
    onArrive={fn}           called once the walkers reach the other side
    logoSrc="/logo.svg"     your real logo from /public
  />
*/

const css = `
.jbw{--bg:#0b1630;--city:#132247;--line:#2b3d6b;--cable:#4a6bb0;--deck:#5573b5;--gold:#e0ac3f;--text:#e8ecf6;--shirt:#e8ecf6;
  position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px;padding:16px;background:var(--bg);color:var(--text)}
[data-theme="light"] .jbw,.light .jbw{--bg:#f7f9fd;--city:#e3e9f6;--line:#c5cfe6;--cable:#8aa0d0;--deck:#3d63b8;--gold:#a87a12;--text:#13224a;--shirt:#13224a}
.jbw-box{width:min(600px,100%);text-align:center}
.jbw svg{display:block;width:100%}
.jbw img{height:40px;margin:0 auto}
.jbw-walker{transition:transform .4s linear}
.jbw-leg{animation:jbw-hip 1s linear infinite;transform-box:view-box;transform-origin:0 0}
.jbw-knee{animation:jbw-knee 1s linear infinite;transform-box:view-box;transform-origin:0 0}
.jbw-back{animation-delay:-.5s}
@keyframes jbw-hip{0%,100%{transform:rotate(-26deg)}50%{transform:rotate(26deg)}}
@keyframes jbw-knee{0%,45%,100%{transform:rotate(4deg)}75%{transform:rotate(55deg)}}
.jbw-still .jbw-leg,.jbw-still .jbw-knee{animation:none}
.jbw-track{height:6px;border-radius:3px;background:var(--line);overflow:hidden}
.jbw-fill{height:100%;background:var(--gold);transition:width .4s linear}
.jbw button{padding:10px 20px;border:0;border-radius:8px;background:var(--gold);color:var(--bg);font-weight:600;cursor:pointer}
@media (prefers-reduced-motion:reduce){.jbw-leg,.jbw-knee{animation:none}.jbw-walker,.jbw-fill{transition:none}}
`;

// Height of the main cable at x, so each hanger meets it
function cableY(x) {
  const curve = (t, a, b, c) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
  if (x < 140) return curve(x / 140, 150, 130, 40);
  if (x > 460) return curve((x - 460) / 140, 40, 130, 150);
  return curve((x - 140) / 320, 40, 250, 40);
}
const hangers = Array.from({ length: 29 }, (_, i) => 20 + i * 20);

function Leg({ back }) {
  const delay = back ? " jbw-back" : "";
  const color = back ? "#8793b3" : "#c3cbe0";
  return (
    <g transform="translate(0 -32)">
      <g className={"jbw-leg" + delay}>
        <path d="M0 0V16" stroke={color} strokeWidth="7" />
        <g transform="translate(0 16)">
          <path className={"jbw-knee" + delay} d="M0 0V15H5" stroke={color} strokeWidth="6" fill="none" />
        </g>
      </g>
    </g>
  );
}

function Person({ color }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <Leg back />
      <path d="M0 -54L1 -33" stroke={color} strokeWidth="13" />
      <Leg />
      <circle cx="2" cy="-68" r="7" fill="#a86f4c" />
      <path d="M-5 -70Q1 -80 9 -71" stroke="#1b1b1b" strokeWidth="4" fill="none" />
      <path d="M0 -52L6 -40L9 -30" stroke={color} strokeWidth="5" fill="none" />
      <path d="M3 -28H19V-16H3ZM8 -28V-31H14V-28" style={{ fill: "var(--gold)", stroke: "var(--gold)" }} strokeWidth="2" />
    </g>
  );
}

export default function BridgeLoader({
  done = false, progress, message = "Loading…", error, onRetry, onArrive, logoSrc,
}) {
  const [guess, setGuess] = useState(0);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  const measured = typeof progress === "number";

  // With no real progress, walk steadily and wait near the end
  useEffect(() => {
    if (done || error || measured) return;
    const id = setInterval(() => setGuess((g) => g + (90 - g) * 0.08), 400);
    return () => clearInterval(id);
  }, [done, error, measured]);

  useEffect(() => {
    if (!done || error) return;
    const id = setTimeout(() => arrive.current?.(), 450);
    return () => clearTimeout(id);
  }, [done, error]);

  const value = done ? 100 : measured ? Math.min(Math.max(progress, 0), 99) : guess;
  const still = Boolean(error) || done;

  return (
    <div className={"jbw" + (still ? " jbw-still" : "")}>
      <style>{css}</style>
      <div className="jbw-box">
        {logoSrc ? <img src={logoSrc} alt="JobBridge" /> : <strong>JobBridge</strong>}

        <svg viewBox="0 0 600 240" aria-hidden="true">
          <path style={{ fill: "var(--city)" }} d="M0 190V130H30V105H55V140H90V95H112V150H160V120H185V190ZM420 190V135H445V100H470V145H505V115H535V150H565V90H600V190Z" />
          {hangers.map((x) => (
            <path key={x} d={`M${x} ${cableY(x)}V180`} style={{ stroke: "var(--cable)" }} strokeWidth="1.5" />
          ))}
          <path d="M0 150Q70 130 140 40Q300 250 460 40Q530 130 600 150" fill="none" style={{ stroke: "var(--gold)" }} strokeWidth="3" />
          <path style={{ fill: "var(--deck)" }} d="M134 34H146V225H134ZM454 34H466V225H454ZM0 180H600V192H0Z" />
          {["#2f7fd1", "var(--shirt)", "#d29a2e"].map((color, i) => (
            <g key={i} className="jbw-walker" style={{ transform: `translate(${20 + value * 4.5 + i * 45}px, 180px)` }}>
              <Person color={color} />
            </g>
          ))}
        </svg>

        <div className="jbw-track" role="progressbar" aria-label={message}
          aria-valuenow={measured ? Math.round(value) : undefined}>
          <div className="jbw-fill" style={{ width: value + "%" }} />
        </div>

        {error ? (
          <div role="alert">
            <p>{error}</p>
            {onRetry && <button onClick={onRetry}>Try again</button>}
          </div>
        ) : (
          <p role="status">
            {done ? "You’ve arrived" : message}
            {measured && ` ${Math.round(value)}%`}
          </p>
        )}
      </div>
    </div>
  );
}
