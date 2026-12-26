import MenuIcon from "./MenuIcon.jsx";

export default function SearchBar({
  searchValue,
  onSearchChange,
  locationValue,
  onLocationChange,
  onSubmit,
}) {
  return (
    <form className="hero-search" role="search" onSubmit={onSubmit}>
      <label className="hero-search-field">
        <span>What</span>
        <div>
          <MenuIcon name="search" />
          <input
            type="search"
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Job title, skill, or organization"
            aria-label="Job title, skill, or organization"
          />
        </div>
      </label>
      <label className="hero-search-field hero-search-location">
        <span>Where</span>
        <div>
          <MenuIcon name="map-pin" />
          <input
            type="text"
            value={locationValue}
            onChange={(event) => onLocationChange(event.target.value)}
            placeholder="City or country"
            aria-label="City or country"
          />
        </div>
      </label>
      <button className="hero-search-button" type="submit" aria-label="Search jobs">
        <MenuIcon name="search" />
        Find a role
      </button>
    </form>
  );
}
