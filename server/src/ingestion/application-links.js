const URL_PATTERN = /https:\/\/[^\s<>"'`]+/gi;

function cleanCandidate(value) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/[),.;!?}\]]+$/g, "")
    .trim();
}

function isSafeCandidate(value, listingUrl) {
  let candidate;
  let listing;

  try {
    candidate = new URL(value);
    listing = new URL(listingUrl);
  } catch {
    return false;
  }

  if (candidate.protocol !== "https:") return false;

  const host = candidate.hostname.toLowerCase();

  if (
    host === "reliefweb.int" ||
    host.endsWith(".reliefweb.int")
  ) {
    return false;
  }

  if (
    candidate.hostname.toLowerCase() ===
      listing.hostname.toLowerCase() &&
    candidate.pathname === listing.pathname
  ) {
    return false;
  }

  return true;
}

export function extractApplicationLinkCandidates(
  instructions,
  listingUrl,
) {
  if (typeof instructions !== "string" || !instructions.trim()) {
    return [];
  }

  const links = instructions.match(URL_PATTERN) || [];

  return [...new Set(
    links
      .map(cleanCandidate)
      .filter((link) => isSafeCandidate(link, listingUrl)),
  )];
}