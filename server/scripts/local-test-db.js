import pg from "pg";

const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isLoopbackPostgresUrl(connectionString) {
  try {
    const url = new URL(connectionString);
    return ["postgres:", "postgresql:"].includes(url.protocol) && loopbackHosts.has(url.hostname);
  } catch {
    return false;
  }
}

export function createLocalTestPool(env = process.env) {
  const connectionString = env.LOCAL_TEST_DATABASE_URL || env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Set LOCAL_TEST_DATABASE_URL to a local PostgreSQL connection before running this test script.");
  }
  if (!isLoopbackPostgresUrl(connectionString)) {
    throw new Error("Local test scripts only connect to localhost, 127.0.0.1, or ::1; no database changes were made.");
  }

  const { Pool } = pg;
  return new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5_000,
  });
}
