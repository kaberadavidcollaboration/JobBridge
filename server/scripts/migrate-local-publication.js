import { readFile } from "node:fs/promises";
import { createLocalTestPool } from "./local-test-db.js";

const migrationFile = "009_job_publication_approval.sql";

const pool = createLocalTestPool({
  LOCAL_TEST_DATABASE_URL: process.env.LOCAL_TEST_DATABASE_URL,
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

    console.log(`Local migration ${migrationFile} applied successfully.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}