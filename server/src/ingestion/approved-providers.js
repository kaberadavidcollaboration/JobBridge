export const approvedProviders = [
  { name: "ReliefWeb", host: "reliefweb.int" },
  { name: "Impactpool", host: "impactpool.org" },
  { name: "Devex", host: "devex.com" },
  { name: "Unstop", host: "unstop.com" },
];

export function getApprovedProviderByName(value) {
  if (typeof value !== "string") return null;
  return approvedProviders.find(
    (provider) => provider.name.toLowerCase() === value.trim().toLowerCase(),
  ) || null;
}

export function getApprovedProviderFromUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  ) {
    return null;
  }

  return approvedProviders.find(({ host }) =>
    url.hostname === host || url.hostname.endsWith(`.${host}`),
  ) || null;
}
