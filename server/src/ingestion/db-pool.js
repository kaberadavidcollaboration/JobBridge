import { pool } from "../lib/db.js";
import { toDatabaseRow } from "./db-mapper.js";

export async function upsertJobsWithPool(jobs) {
  if (!Array.isArray(jobs)) throw new TypeError("jobs must be an array.");
  if (!jobs.length) return 0;

  const rows = jobs.map(toDatabaseRow);
  const columns = Object.keys(rows[0]);
  const values = [];
  const placeholders = rows.map((row, rowIndex) => {
    const rowPlaceholders = columns.map((column, columnIndex) => {
      values.push(row[column] ?? null);
      return `$${rowIndex * columns.length + columnIndex + 1}`;
    });
    return `(${rowPlaceholders.join(", ")})`;
  });

  const { rowCount } = await pool.query(
    `INSERT INTO public.jobs (${columns.join(", ")})
     VALUES ${placeholders.join(", ")}
     ON CONFLICT (source_url) DO NOTHING`,
    values,
  );
  return rowCount;
}
