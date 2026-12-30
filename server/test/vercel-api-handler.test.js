import test from "node:test";
import assert from "node:assert/strict";
import { stripVercelRoutePath } from "../../api/[...path].js";

test("removes the Vercel catch-all path while preserving query options", () => {
  const req = {
    url: "/api/jobs?limit=100&offset=0",
    query: { path: ["jobs"], limit: "100", offset: "0" },
  };

  stripVercelRoutePath(req);

  assert.deepEqual(req.query, { limit: "100", offset: "0" });
});

test("removes the Vercel catch-all path when the platform rewrites the request URL", () => {
  const req = {
    url: "/?limit=100&offset=0",
    query: { path: ["jobs"], limit: "100", offset: "0" },
  };

  stripVercelRoutePath(req);

  assert.deepEqual(req.query, { limit: "100", offset: "0" });
});

test("removes the Vercel catch-all path from the URL before Express parses it", () => {
  const req = {
    url: "/api/jobs?path=jobs&limit=100&offset=0",
    query: { limit: "100", offset: "0" },
  };

  stripVercelRoutePath(req);

  assert.equal(req.url, "/api/jobs?limit=100&offset=0");
  assert.deepEqual(req.query, { limit: "100", offset: "0" });
});

test("removes the literal ...path catch-all parameter", () => {
  const req = {
    url: "/api/jobs?...path=jobs&limit=100&offset=0",
    query: { "...path": ["jobs"], limit: "100", offset: "0" },
  };

  stripVercelRoutePath(req);

  assert.equal(req.url, "/api/jobs?limit=100&offset=0");
  assert.deepEqual(req.query, { limit: "100", offset: "0" });
});
