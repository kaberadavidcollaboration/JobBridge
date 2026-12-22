import "dotenv/config";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before running migrations.");
}

const { Pool } = pg;
const supabaseCa = readFileSync(new URL("../supabase-ca.crt", import.meta.url), "utf8");

const sslConfig = process.env.DATABASE_SSL === "true"
  ? { rejectUnauthorized: true, ca: supabaseCa }
  : { rejectUnauthorized: false };

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslConfig,
  max: 10,
  connectionTimeoutMillis: 10_000,
});

try {
  const migration = await readFile(
    new URL("../db/migrations/007_job_classification_taxonomy.sql", import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(migration);
    await client.query("COMMIT");
    console.log("Database migration applied successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
