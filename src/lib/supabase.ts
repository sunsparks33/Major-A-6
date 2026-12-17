import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
const supabaseKey = publishableKey || anonKey;
const placeholder = /your[_ -]?key|placeholder|example|changeme|<.*>/i;
const isSupportedKey = supabaseKey.startsWith("sb_publishable_") || (supabaseKey.startsWith("eyJ") && supabaseKey.split(".").length === 3);
const isSupabaseUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl);

export const supabaseConfigIssue = !supabaseUrl
  ? "NEXT_PUBLIC_SUPABASE_URL is missing."
  : !isSupabaseUrl
    ? "NEXT_PUBLIC_SUPABASE_URL must be a valid Supabase project URL."
    : !supabaseKey
      ? "Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY."
      : placeholder.test(supabaseKey) || !isSupportedKey
        ? "The Supabase publishable/anon key is a placeholder or has an unsupported format."
        : null;

/** Browser-safe client. `null` keeps local preview usable without env configuration. */
export const supabase = !supabaseConfigIssue ? createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  // Do not set Authorization here. supabase-js attaches the current session token per request.
}) : null;
