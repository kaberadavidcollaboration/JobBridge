import test from "node:test";
import assert from "node:assert/strict";
import dns from "node:dns";
import { resolveDatabaseHost } from "../src/lib/db.js";

test("resolves database host IPv4 addresses through resolve4", () => {
  const originalResolve4 = dns.resolve4;
  const originalLookup = dns.lookup;
  dns.resolve4 = (_hostname, callback) => callback(null, ["54.229.189.117"]);
  dns.lookup = () => assert.fail("normal lookup should not run after resolve4 succeeds");

  try {
    resolveDatabaseHost("aws-1-eu-west-1.pooler.supabase.com", {}, (error, address, family) => {
      assert.ifError(error);
      assert.equal(address, "54.229.189.117");
      assert.equal(family, 4);
    });
  } finally {
    dns.resolve4 = originalResolve4;
    dns.lookup = originalLookup;
  }
});

test("falls back to normal lookup when resolve4 fails", () => {
  const originalResolve4 = dns.resolve4;
  const originalLookup = dns.lookup;
  dns.resolve4 = (_hostname, callback) => callback(new Error("DNS failure"));
  dns.lookup = (_hostname, _options, callback) => callback(null, "127.0.0.1", 4);

  try {
    resolveDatabaseHost("db.example.invalid", {}, (error, address, family) => {
      assert.ifError(error);
      assert.equal(address, "127.0.0.1");
      assert.equal(family, 4);
    });
  } finally {
    dns.resolve4 = originalResolve4;
    dns.lookup = originalLookup;
  }
});
