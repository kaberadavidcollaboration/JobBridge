import RwandaHeroScene from "./RwandaHeroScene.jsx";
import SearchBar from "./SearchBar.jsx";

export default function Hero({
  searchValue,
  onSearchChange,
  locationValue,
  onLocationChange,
  onSubmit,
  onSelectMapPlace,
}) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <RwandaHeroScene onSelectPlace={onSelectMapPlace} />
      <div className="hero-inner">
        <div className="hero-copy-block">
          <h1 id="hero-title">Bridge the gap to<br /><span>your next job in Rwanda.</span></h1>
          <p className="hero-copy">Browse jobs based in Rwanda and remote roles that explicitly accept applicants in Rwanda. Apply through the official hiring process.</p>
        </div>
        <SearchBar
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          locationValue={locationValue}
          onLocationChange={onLocationChange}
          onSubmit={onSubmit}
        />
      </div>
    </section>
  );
}
