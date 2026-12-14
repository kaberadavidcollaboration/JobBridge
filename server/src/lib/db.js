import { readFileSync } from "node:fs";
import pg from "pg";

const { Pool } = pg;
const supabaseCa = readFileSync(new URL("../../supabase-ca.crt", import.meta.url), "utf8");

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true, ca: supabaseCa },
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 30_000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error.", error);
});
