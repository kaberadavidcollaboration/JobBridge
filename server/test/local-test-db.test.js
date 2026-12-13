import assert from "node:assert/strict";
import test from "node:test";
import { createLocalTestPool, isLoopbackPostgresUrl } from "../scripts/local-test-db.js";

test("local test database guard accepts only PostgreSQL loopback URLs", () => {
  assert.equal(isLoopbackPostgresUrl("postgresql://test:test@localhost:5432/jobs"), true);
  assert.equal(isLoopbackPostgresUrl("postgres://test:test@127.0.0.1/jobs"), true);
  assert.equal(isLoopbackPostgresUrl("postgres://test:test@[::1]/jobs"), true);
  assert.equal(isLoopbackPostgresUrl("postgres://test:test@db.example.com/jobs"), false);
  assert.equal(isLoopbackPostgresUrl("https://localhost/jobs"), false);
  assert.equal(isLoopbackPostgresUrl("invalid"), false);
});

test("local test scripts refuse remote database URLs before connecting", () => {
  assert.throws(
    () => createLocalTestPool({ LOCAL_TEST_DATABASE_URL: "postgres://test:test@db.example.com/jobs" }),
    /only connect to localhost/,
  );
  assert.throws(
    () => createLocalTestPool({}),
    /Set LOCAL_TEST_DATABASE_URL/,
  );
});
