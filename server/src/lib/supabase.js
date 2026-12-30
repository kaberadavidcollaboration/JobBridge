import { createClient } from "@supabase/supabase-js";
import { ProxyAgent } from "undici";
import { getDatabaseProxyUrl } from "./postgres-proxy.js";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY
  || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured.");
}

const proxyUrl = getDatabaseProxyUrl();
const proxyAgent = proxyUrl ? new ProxyAgent(proxyUrl) : null;
const supabaseFetch = proxyAgent
  ? (input, init) => globalThis.fetch(input, { ...init, dispatcher: proxyAgent })
  : globalThis.fetch;

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  global: { fetch: supabaseFetch },
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

export async function closeSupabaseProxy() {
  await proxyAgent?.close();
}
