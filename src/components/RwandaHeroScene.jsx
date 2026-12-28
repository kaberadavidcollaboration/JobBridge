import { Component, useEffect, useMemo, useRef, useState } from "react";
import provinces from "../data/rwanda-provinces.geo.json";

const BOUNDS = { minLon: 28.86, maxLon: 30.91, minLat: -2.85, maxLat: -1.05 };
const VIEW = { width: 560, height: 680, left: 44, top: 28, mapWidth: 450, mapHeight: 395 };
const PROVINCE_NAMES = provinces.features.map((feature) => feature.properties.name);
const KIGALI = [30.0619, -1.9441];

function project([longitude, latitude]) {
  return [
    VIEW.left + ((longitude - BOUNDS.minLon) / (BOUNDS.maxLon - BOUNDS.minLon)) * VIEW.mapWidth,
    VIEW.top + ((BOUNDS.maxLat - latitude) / (BOUNDS.maxLat - BOUNDS.minLat)) * VIEW.mapHeight,
  ];
}

function featurePath(feature) {
  return feature.geometry.coordinates.map((ring) => ring.map((point, index) => {
    const [x, y] = project(point);
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ") + " Z").join(" ");
}

function isWebGLAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function isLowPoweredDevice() {
  const memory = navigator.deviceMemory;
  const processors = navigator.hardwareConcurrency;
  return (typeof memory === "number" && memory <= 2)
    || (typeof processors === "number" && processors <= 2);
}

function ProvinceMap({ activeProvince, onActivate, onSelectProvince }) {
  const paths = useMemo(() => provinces.features.map((feature) => ({
    name: feature.properties.name,
    d: featurePath(feature),
  })), []);
  const [kigaliX, kigaliY] = project(KIGALI);

  return (
    <svg
      className="rwanda-hero-map"
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      role="group"
      aria-label="Choose a Rwanda province to filter job opportunities."
    >
      <defs>
        <pattern id="rwanda-map-grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="#63b8ff" opacity=".38" />
        </pattern>
        <radialGradient id="rwanda-map-glow">
          <stop offset="0" stopColor="#0a66ff" stopOpacity=".33" />
          <stop offset="1" stopColor="#0a66ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rwanda-skyline-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#173c78" />
          <stop offset="1" stopColor="#06102a" />
        </linearGradient>
        <filter id="rwanda-star-glow" x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <ellipse cx="314" cy="252" rx="260" ry="265" fill="url(#rwanda-map-glow)" />
      <rect x="14" y="12" width="532" height="628" fill="url(#rwanda-map-grid)" opacity=".42" />
      <g className="rwanda-map-provinces">
        {paths.map(({ name, d }, index) => (
          <path
            key={name}
            d={d}
            className={activeProvince === name ? "rwanda-map-province is-active" : "rwanda-map-province"}
            style={{ "--province-index": index }}
            onPointerEnter={() => onActivate(name)}
            onPointerLeave={() => onActivate(null)}
            onClick={() => onSelectProvince(name)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelectProvince(name);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Find jobs in ${name}`}
          />
        ))}
        <path
          className="rwanda-map-outline"
          d={paths.map(({ d }) => d).join(" ")}
          aria-hidden="true"
        />
      </g>
      <g className="rwanda-kigali-marker" transform={`translate(${kigaliX} ${kigaliY})`}>
        <circle className="rwanda-kigali-pulse" r="17" />
        <path d="m0-12 3.1 7.1 7.7.7-5.8 5.1 1.7 7.5L0 4.5-6.7 8.4-5 1l-5.8-5.2 7.7-.7Z" />
        <text x="15" y="-10">KIGALI</text>
      </g>
      <g className="rwanda-skyline" aria-hidden="true">
        <path className="rwanda-skyline-ground" d="M0 591Q140 568 282 588t278 0v92H0Z" />
        <path className="rwanda-skyline-bridge" d="M-5 606q132-38 278 0t292 0" />
        <g className="rwanda-building">
          <path d="M19 672V526l45-17 44 17v146Z" />
          <path d="M119 672V481l37-21 39 21v191Z" />
          <path d="M201 672V535l38-14 40 14v137Z" />
          <path d="M280 672V493l48-19 48 19v179Z" />
          <path d="M382 672V524l39-16 42 16v148Z" />
          <path d="M470 672V550l32-12 33 12v122Z" />
        </g>
        <g className="rwanda-building-windows">
          {[...Array(6)].map((_, row) => (
            <g key={row} transform={`translate(0 ${row * 19})`}>
              <path d="M31 535h8v9h-8zm19-7h8v9h-8zm21 7h8v9h-8zm19 7h8v9h-8z" />
              <path d="M130 490h7v10h-7zm18-10h7v10h-7zm20 10h7v10h-7z" />
              <path d="M291 500h8v9h-8zm20-8h8v9h-8zm20 8h8v9h-8z" />
              <path d="M393 532h8v9h-8zm18-8h8v9h-8zm20 8h8v9h-8z" />
            </g>
          ))}
        </g>
        <g className="rwanda-convention-center">
          <path d="M103 672v-34q39-29 78 0v34Z" />
          <path d="M111 638a31 31 0 0 1 62 0Z" />
          <path d="M121 628q21-29 42 0m-51 8h61" />
        </g>
        <path className="rwanda-skyline-base" d="M0 672h560v8H0z" />
      </g>
    </svg>
  );
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("The interactive Rwanda hero could not start; keeping its static illustration.", error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function RwandaHeroScene({ onSelectPlace = () => {} }) {
  const rootRef = useRef(null);
  const [activeProvince, setActiveProvince] = useState(null);
  const [inView, setInView] = useState(false);
  const [CanvasScene, setCanvasScene] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [scrollZoom, setScrollZoom] = useState(0);
  const [motionAllowed, setMotionAllowed] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionSupport = () => {
      setMotionAllowed(!motionPreference.matches && isWebGLAvailable() && !isLowPoweredDevice());
    };
    updateMotionSupport();
    motionPreference.addEventListener("change", updateMotionSupport);

    const element = rootRef.current;
    if (!element || !("IntersectionObserver" in window)) {
      setInView(true);
      return () => motionPreference.removeEventListener("change", updateMotionSupport);
    }

    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    }, { rootMargin: "160px 0px" });
    observer.observe(element);
    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", updateMotionSupport);
    };
  }, []);

  useEffect(() => {
    if (!inView || !motionAllowed || CanvasScene) return undefined;
    let active = true;
    import("./RwandaHeroCanvas.jsx")
      .then((module) => {
        if (active) setCanvasScene(() => module.default);
      })
      .catch((error) => {
        console.error("Unable to load the interactive Rwanda hero; keeping its static illustration.", error);
      });
    return () => {
      active = false;
    };
  }, [inView, motionAllowed, CanvasScene]);

  useEffect(() => {
    if (!inView || !motionAllowed) return undefined;
    const updateScrollZoom = () => {
      if (!rootRef.current) return;
      const bounds = rootRef.current.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -bounds.top / Math.max(bounds.height, 1)));
      setScrollZoom(progress);
    };
    window.addEventListener("scroll", updateScrollZoom, { passive: true });
    updateScrollZoom();
    return () => window.removeEventListener("scroll", updateScrollZoom);
  }, [inView, motionAllowed]);

  const adjustZoom = (change) => setZoom((current) => Math.max(.85, Math.min(1.3, Number((current + change).toFixed(2)))));

  return (
    <div
      ref={rootRef}
      className={`rwanda-hero-scene${CanvasScene && motionAllowed ? " has-webgl-scene" : ""}`}
      role="group"
      aria-label="Interactive decorative map of Rwanda"
    >
      <div className="rwanda-hero-art" style={{ "--hero-scene-zoom": zoom }}>
        <ProvinceMap
          activeProvince={activeProvince}
          onActivate={setActiveProvince}
          onSelectProvince={onSelectPlace}
        />
        {inView && motionAllowed && CanvasScene && (
          <SceneErrorBoundary>
            <CanvasScene
              activeProvince={activeProvince}
              onProvinceChange={setActiveProvince}
              onSelectProvince={onSelectPlace}
              visible={inView}
              zoom={zoom}
              scrollZoom={scrollZoom}
            />
          </SceneErrorBoundary>
        )}
      </div>
      <div className="rwanda-scene-caption" aria-live="polite">
        <span className="rwanda-caption-star" aria-hidden="true">✦</span>
        {activeProvince || "KIGALI · RWANDA"}
      </div>
      <div className="rwanda-scene-controls" aria-label="Map controls">
        <div className="rwanda-province-picker" aria-label="Explore provinces">
          {PROVINCE_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              className={activeProvince === name ? "is-active" : ""}
              onFocus={() => setActiveProvince(name)}
              onBlur={() => setActiveProvince(null)}
              onMouseEnter={() => setActiveProvince(name)}
              onMouseLeave={() => setActiveProvince(null)}
              onClick={() => onSelectPlace(name)}
              aria-label={`Find jobs in ${name}`}
            >
              {name.replace(" Province", "").replace("City of ", "")}
            </button>
          ))}
        </div>
        <div className="rwanda-zoom-controls">
          <button type="button" aria-label="Zoom in on Rwanda" onClick={() => adjustZoom(.08)}>+</button>
          <button type="button" aria-label="Zoom out on Rwanda" onClick={() => adjustZoom(-.08)}>−</button>
        </div>
      </div>
      <p className="rwanda-map-attribution">
        Boundaries: <a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">geoBoundaries</a>
        {" · "}
        <a href="https://rwanda.africageoportal.com/datasets/dac12729b2cd4f0db92fddaa6a80460d_0" target="_blank" rel="noreferrer">Rwanda Geo Portal</a>
        {" · CC BY 4.0"}
      </p>
      <div className="rwanda-scene-sr-only" aria-live="polite">
        {activeProvince ? `${activeProvince} highlighted` : ""}
      </div>
    </div>
  );
}
