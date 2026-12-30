import test from "node:test";
import assert from "node:assert/strict";
import { stripVercelRoutePath } from "../../api/[...path].js";

test("removes the matching Vercel catch-all path while preserving query options", () => {
  const req = {
    url: "/api/jobs?limit=100&offset=0",
    query: { path: ["jobs"], limit: "100", offset: "0" },
  };

  stripVercelRoutePath(req);

  assert.deepEqual(req.query, { limit: "100", offset: "0" });
});

test("does not remove an unrelated path query value", () => {
  const req = {
    url: "/api/jobs?limit=100",
    query: { path: ["other"], limit: "100" },
  };

  stripVercelRoutePath(req);

  assert.deepEqual(req.query, { path: ["other"], limit: "100" });
});
