import test from "node:test";
import assert from "node:assert/strict";
import { getUnsupportedQueryKeys } from "../src/routes/jobs.js";
import { getErrorDiagnostic } from "../src/app.js";
import { authenticateAdminBypass } from "../src/middleware/auth.js";

test("reports unsupported query keys while allowing supported keys", () => {
  const allowedQuery = new Set(["limit", "offset"]);
  const query = { limit: "100", offset: "0", path: ["jobs"] };

  assert.deepEqual(getUnsupportedQueryKeys(query, allowedQuery), ["path"]);
});

test("returns only safe error type and code diagnostics", () => {
  const error = Object.assign(new Error("secret database detail"), {
    code: "ECONNREFUSED",
  });

  assert.deepEqual(getErrorDiagnostic(error), {
    name: "Error",
    code: "ECONNREFUSED",
  });
});

test("temporary unauthenticated admin bypass sets an admin auth identity", async () => {
  const originalValue = process.env.ALLOW_UNAUTHENTICATED_ADMIN;
  process.env.ALLOW_UNAUTHENTICATED_ADMIN = "true";
  const req = {};
  let nextCalled = false;

  try {
    await authenticateAdminBypass(req, {}, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.deepEqual(req.auth, {
      id: "temporary-admin",
      email: "temporary-admin@jobbridge.local",
      role: "admin",
    });
  } finally {
    if (originalValue === undefined) delete process.env.ALLOW_UNAUTHENTICATED_ADMIN;
    else process.env.ALLOW_UNAUTHENTICATED_ADMIN = originalValue;
  }
});
