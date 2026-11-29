// The Supabase Auth client (spec §2.7, in docs/specs/accounts.md). It's made once, from
// GET /api/config, so the browser holds only the publishable key. Only its Auth part is used.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { components } from "../api/schema";

export type AuthClient = SupabaseClient["auth"];
type SupabaseConfig = components["schemas"]["SupabaseConfig"];

let client: Promise<AuthClient> | undefined;

async function loadConfig(): Promise<SupabaseConfig> {
  // Plain fetch: the API client adds the sign-in token, which needs this client first.
  const response = await globalThis.fetch(new URL("/api/config", globalThis.location.origin));
  if (!response.ok) throw new Error(`GET /api/config answered ${response.status}`);
  return (await response.json()) as SupabaseConfig;
}

async function makeClient(): Promise<AuthClient> {
  const config = await loadConfig();
  return createClient(config.supabase_url, config.supabase_publishable_key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // There are no magic links or OAuth redirects, so the address is never a sign-in.
      detectSessionInUrl: false,
      // The session lives in localStorage. Where storage is blocked, supabase-js keeps it in
      // memory instead, so signing in still works until the page is reloaded.
    },
  }).auth;
}

/** The one Auth client for the page. If the config can't be loaded, the next call tries again. */
export function authClient(): Promise<AuthClient> {
  client ??= makeClient().catch((error: unknown) => {
    client = undefined;
    throw error;
  });
  return client;
}
