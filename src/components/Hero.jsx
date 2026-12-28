import AnimatedStat from "./AnimatedStat.jsx";
import MenuIcon from "./MenuIcon.jsx";
import RwandaHeroScene from "./RwandaHeroScene.jsx";
import SearchBar from "./SearchBar.jsx";

export default function Hero({
  searchValue,
  onSearchChange,
  locationValue,
  onLocationChange,
  onSubmit,
  onQuickFilter,
  onSelectMapPlace,
  stats,
}) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <RwandaHeroScene onSelectPlace={onSelectMapPlace} />
      <div className="hero-inner">
        <div className="hero-copy-block">
          <p className="eyebrow"><MenuIcon name="sparkles" className="eyebrow-star" /> RWANDA’S NEXT OPPORTUNITY STARTS HERE</p>
          <h1 id="hero-title">Bridge the gap to<br /><span>your next job in Rwanda.</span></h1>
          <p className="hero-copy">Discover meaningful work across Rwanda and beyond. Find your next opportunity and apply directly through the official hiring process.</p>
        </div>
        <SearchBar
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          locationValue={locationValue}
          onLocationChange={onLocationChange}
          onSubmit={onSubmit}
        />
        <div className="hero-quick-filters" aria-label="Quick filters">
          <span>Popular:</span>
          {["Remote", "Kigali", "Internships", "IT"].map((filter) => (
            <button type="button" key={filter} onClick={() => onQuickFilter(filter)}>{filter}</button>
          ))}
        </div>
        <div className="hero-stats" aria-label="Live opportunity statistics">
          <AnimatedStat icon="jobs" value={stats.jobs} label="Open roles" />
          <AnimatedStat icon="dashboard" value={stats.companies} label="Organizations" />
          <AnimatedStat icon="sparkles" value={stats.addedToday} label="Added today" />
        </div>
      </div>
    </section>
  );
}
