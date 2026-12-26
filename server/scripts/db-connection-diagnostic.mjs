import pg from "pg";
import "dotenv/config";
import { readFileSync } from "node:fs";

const supabaseCa = readFileSync(new URL("../supabase-ca.crt", import.meta.url), "utf8");

const c = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true, ca: supabaseCa },
  connectionTimeoutMillis: 10000
});

try {
  await c.connect();
  console.log("CONNECTED");
  const r = await c.query("SELECT NOW()");
  console.log("SERVER TIME:", r.rows[0]);
} catch (e) {
  console.log("ERROR:", e.message);
  console.log("CODE:", e.code || "No error code");
} finally {
  await c.end().catch(() => {});
}
