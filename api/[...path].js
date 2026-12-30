let appPromise;

const requiredApiEnvironment = [
  ["DATABASE_URL", process.env.DATABASE_URL],
  ["SUPABASE_URL", process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL],
  [
    "SUPABASE_PUBLISHABLE_KEY",
    process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  ],
];

export function stripVercelRoutePath(req) {
  const query = req.query;
  if (query && (Object.hasOwn(query, "path") || Object.hasOwn(query, "...path"))) {
    const sanitizedQuery = { ...query };
    delete sanitizedQuery.path;
    delete sanitizedQuery["...path"];
    Object.defineProperty(req, "query", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: sanitizedQuery,
    });
  }

  const requestUrl = String(req.url || "");
  const queryIndex = requestUrl.indexOf("?");
  if (queryIndex === -1) return;

  const searchParams = new URLSearchParams(requestUrl.slice(queryIndex + 1));
  if (!searchParams.has("path") && !searchParams.has("...path")) return;

  // Express 5 parses req.query from req.url, so remove Vercel metadata there too.
  searchParams.delete("path");
  searchParams.delete("...path");
  const search = searchParams.toString();
  req.url = `${requestUrl.slice(0, queryIndex)}${search ? `?${search}` : ""}`;
}

export default async function handler(req, res) {
  const missing = requiredApiEnvironment
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length) {
    return res.status(503).json({
      error: `API configuration is incomplete. Set these Vercel Production variables: ${missing.join(", ")}.`,
    });
  }

  try {
    if (!appPromise) {
      appPromise = import("../server/src/app.js");
    }
    const { default: app } = await appPromise;
    stripVercelRoutePath(req);
    return app(req, res);
  } catch (error) {
    console.error("Vercel API initialization failed.", error);
    return res.status(500).json({ error: "The API could not initialize." });
  }
}
