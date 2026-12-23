import { readFileSync } from "node:fs";
import pg from "pg";

const { Pool } = pg;
const supabaseCa = readFileSync(new URL("../../supabase-ca.crt", import.meta.url), "utf8");

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false, ca: supabaseCa },
  max: 5,
  idleTimeoutMillis: 60_000,
  connectionTimeoutMillis: 60_000,
});

pool.on("error", (error) => {
  console.error("PostgreSQL pool error, retrying...", error);
  // Don't crash on transient errors
});
