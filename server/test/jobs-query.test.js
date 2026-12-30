import test from "node:test";
import assert from "node:assert/strict";
import { getUnsupportedQueryKeys } from "../src/routes/jobs.js";
import { getErrorDiagnostic } from "../src/app.js";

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
