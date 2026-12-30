import test from "node:test";
import assert from "node:assert/strict";
import { isInvalidAccessTokenError } from "../src/lib/supabase-auth-error.js";

test("classifies Supabase bad JWT responses as invalid access tokens", () => {
  assert.equal(
    isInvalidAccessTokenError({ status: 403, code: "bad_jwt" }),
    true,
  );
  assert.equal(isInvalidAccessTokenError({ status: 401 }), true);
});

test("does not classify other Supabase errors as invalid access tokens", () => {
  assert.equal(
    isInvalidAccessTokenError({ status: 403, code: "unexpected_failure" }),
    false,
  );
  assert.equal(isInvalidAccessTokenError({ status: 503 }), false);
});
