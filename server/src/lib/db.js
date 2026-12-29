import { readFileSync } from "node:fs";
import pg from "pg";
import { createPostgresProxyStreamFactory, getDatabaseProxyUrl } from "./postgres-proxy.js";

const { Pool } = pg;
const supabaseCa = readFileSync(new URL("../../supabase-ca.crt", import.meta.url), "utf8");
const databaseProxyUrl = getDatabaseProxyUrl();
const isVercelRuntime = process.env.VERCEL === "1";

if (databaseProxyUrl) {
  console.info("PostgreSQL connections will use the configured HTTP proxy tunnel.");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true, ca: supabaseCa },
  max: isVercelRuntime ? 1 : 5,
  idleTimeoutMillis: isVercelRuntime ? 10_000 : 60_000,
  connectionTimeoutMillis: 10_000,
  options: "-c statement_timeout=15000",
  ...(databaseProxyUrl ? { stream: createPostgresProxyStreamFactory(databaseProxyUrl) } : {}),
});

pool.on("error", (error) => {
  console.error("PostgreSQL pool error, retrying...", error);
  // Don't crash on transient errors
});
