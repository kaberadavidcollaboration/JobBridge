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

export async function signOut() {
  if (!supabase) {
    throw new Error("Supabase sign-in is not configured.");
  }

  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function sendPasswordReset(email) {
  if (!supabase) {
    throw new Error("Supabase sign-in is not configured.");
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) throw error;
}

export async function getCurrentProfile() {
  if (!supabase) {
    throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.");
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to access your dashboard.");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) {
    throw new Error("Your JobBridge profile was not found. Apply the database migration, then sign in again.");
  }

  return { id: user.id, email: user.email, role: profile.role };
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
