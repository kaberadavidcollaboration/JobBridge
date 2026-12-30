import "dotenv/config";

const requiredEnvironment = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
if (missingEnvironment.length) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(", ")}.`);
}

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}

const [{ default: app }, { pool }, { closeSupabaseProxy }] = await Promise.all([
  import("./app.js"),
  import("./lib/db.js"),
  import("./lib/supabase.js"),
]);

const server = app.listen(port, () => {
  console.log(`JobBridge API listening on port ${port}.`);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await Promise.all([pool.end(), closeSupabaseProxy()]);
      process.exit(0);
    });
  });
}
