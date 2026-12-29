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
    return app(req, res);
  } catch (error) {
    console.error("Vercel API initialization failed.", error);
    return res.status(500).json({ error: "The API could not initialize." });
  }
}
