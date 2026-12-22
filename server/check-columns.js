import "dotenv/config";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before checking the jobs table.");
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 1,
  connectionTimeoutMillis: 30_000,
});

pool.query(`
  SELECT column_name, data_type
  FROM information_schema.columns
  WHERE table_name = 'jobs'
  ORDER BY ordinal_position
`).then(r => {
  console.log('Columns in jobs table:');
  r.rows.forEach(row => {
    console.log(`  ${row.column_name} (${row.data_type})`);
  });
  pool.end();
}).catch(e => {
  console.error('Error:', e.message);
  pool.end();
});