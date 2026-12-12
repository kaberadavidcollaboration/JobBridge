import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, publishableKey, {
      auth: {
        flowType: "pkce",
      },
    })
  : null;

const oauthProviders = {
  google: { provider: "google" },
  linkedin: { provider: "linkedin_oidc" },
  microsoft: { provider: "azure", scopes: "email" },
};

export async function signInWithEmail(email, password) {
  if (!supabase) {
    throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signInWithProvider(name) {
  if (!supabase) {
    throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.");
  }

  const provider = oauthProviders[name];
  if (!provider) {
    throw new Error("Unsupported sign-in provider.");
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.provider,
    options: {
      redirectTo: `${window.location.origin}/login`,
      skipBrowserRedirect: true,
      ...(provider.scopes ? { scopes: provider.scopes } : {}),
    },
  });
  if (error) throw error;
  if (!data.url) {
    throw new Error("Supabase did not return an authorization URL.");
  }
  return data.url;
}
