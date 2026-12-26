import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getOrganizationName, isExpired } from "../lib/job-utils.js";

export default function RwandaMap({ jobs = [], highlightedJobId }) {
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const containerRef = useRef(null);
  const [map, setMap] = useState(null);
  const [markers, setMarkers] = useState([]);

  // Rwanda center coordinates
  const RWANDA_CENTER = [-1.9403, 29.8739];

  useEffect(() => {
    if (!window.L || !containerRef.current) return;

    const mapInstance = window.L.map(containerRef.current, {
      center: RWANDA_CENTER,
      zoom: 8,
      zoomControl: true,
      attributionControl: true,
    });

    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(mapInstance);

    setMap(mapInstance);

    return () => {
      if (mapInstance) {
        mapInstance.remove();
        setMap(null);
      }
    };
  }, []);

  useEffect(() => {
    if (!map || !jobs.length) return;

    // Clear existing markers
    markers.forEach((m) => map.removeLayer(m));
    setMarkers([]);

    const newMarkers = jobs
      .filter((job) => job.lat != null && job.lng != null)
      .map((job) => {
        const marker = window.L.marker([job.lat, job.lng]).addTo(map);

        const isJobExpired = isExpired(job);
        const popupContent = `
          <div class="job-popup" style="font-family: system-ui, -apple-system, sans-serif; min-width: 220px;">
            <div style="font-weight: 700; font-size: 15px; margin-bottom: 4px; color: #111827;">${job.title || "Opportunity"}</div>
            <div style="font-size: 13px; color: #4b5563; margin-bottom: 6px;">${getOrganizationName(job)}</div>
            <div style="font-size: 12px; color: #6b7280; margin-bottom: 8px;">
              📍 ${job.location || "Location not listed"}
            </div>
            ${isJobExpired ? '<div style="font-size: 11px; color: #dc2626; margin-top: 6px;">Applications closed</div>' : ""}
          </div>
        `;

        marker.bindPopup(popupContent);

        // Click marker → open job detail page (client-side navigation)
        marker.on("click", () => {
          navigate(`/jobs/${job.slug}`);
        });

        if (highlightedJobId && job.id === highlightedJobId) {
          marker.openPopup();
          map.setView([job.lat, job.lng], 13, { animate: true, duration: 1 });
        }

        return marker;
      });

    setMarkers(newMarkers);
  }, [map, jobs, highlightedJobId, navigate]);

  return (
    <div className="rwanda-map-wrapper" ref={containerRef} style={{ width: "100%", height: "100%", position: "relative" }}>
      <div ref={mapRef} id="rwanda-map" style={{ width: "100%", height: "100%" }} />
    </div>
  );
}