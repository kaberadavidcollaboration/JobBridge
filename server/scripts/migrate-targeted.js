import "dotenv/config";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import pg from "pg";

const migrationFiles = new Set([
  "004_jobs_deduplication.sql",
  "005_remove_practice_books.sql",
  "006_job_descriptions_and_images.sql",
  "007_job_classification_taxonomy.sql",
  "008_jobs_source_url_upsert.sql",
  "010_source_jobs_optional_apply_url.sql",
]);
const migrationFile = process.argv[2];

if (!migrationFiles.has(migrationFile)) {
  throw new Error("Specify an approved targeted migration filename.");
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before running migrations.");
}

const { Pool } = pg;
const supabaseCa = readFileSync(new URL("../supabase-ca.crt", import.meta.url), "utf8");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true, ca: supabaseCa },
  max: 1,
  connectionTimeoutMillis: 5_000,
});

try {
  const migration = await readFile(
    new URL(`../db/migrations/${migrationFile}`, import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(migration);
    await client.query("COMMIT");
    console.log(`Targeted migration ${migrationFile} applied successfully.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
