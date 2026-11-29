// A test double for Supabase's Auth client. Tests render signed in unless they say
// otherwise; `fakeAuth` lets a test sign out, fail the next sign-in, or fail renewal.
import type { AuthError, Session } from "@supabase/supabase-js";
import type { AuthClient } from "../auth/supabase";

type Listener = (event: string, session: Session | null) => void;
type SignInResult = { error: Pick<AuthError, "message" | "status" | "code" | "name"> | null };

export function makeSession(token = "test-access-token"): Session {
  return {
    access_token: token,
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: "user-sam",
      email: "sam@example.com",
      aud: "authenticated",
      app_metadata: {},
      user_metadata: { display_name: "Sam Okafor" },
      created_at: "2026-11-01T00:00:00Z",
    },
  };
}

function createFakeAuth() {
  const listeners = new Set<Listener>();
  const state = {
    session: makeSession() as Session | null,
    signInResult: { error: null } as SignInResult,
    refreshFails: false,
    renewedToken: "renewed-access-token",
    calls: [] as string[],
  };
  const emit = (event: string, session: Session | null) => {
    state.session = session;
    for (const listener of [...listeners]) listener(event, session);
  };

  const client = {
    getSession: async () => ({ data: { session: state.session }, error: null }),
    onAuthStateChange: (listener: Listener) => {
      listeners.add(listener);
      // Like Supabase, the current session arrives a moment after subscribing.
      queueMicrotask(() => listeners.has(listener) && listener("INITIAL_SESSION", state.session));
      return {
        data: { subscription: { id: "test", callback: listener, unsubscribe: () => listeners.delete(listener) } },
      };
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      state.calls.push(`signInWithPassword ${email} ${password}`);
      const { error } = state.signInResult;
      if (!error) emit("SIGNED_IN", makeSession());
      return { data: { session: error ? null : state.session, user: null }, error };
    },
    signOut: async (options?: { scope?: string }) => {
      state.calls.push(`signOut ${options?.scope ?? "global"}`);
      emit("SIGNED_OUT", null);
      return { error: null };
    },
    refreshSession: async () => {
      state.calls.push("refreshSession");
      if (state.refreshFails)
        return { data: { session: null, user: null }, error: { message: "Invalid Refresh Token" } };
      const session = makeSession(state.renewedToken);
      emit("TOKEN_REFRESHED", session);
      return { data: { session, user: session.user }, error: null };
    },
  };

  return {
    client: client as unknown as AuthClient,
    state,
    emit,
    reset() {
      listeners.clear();
      state.session = makeSession();
      state.signInResult = { error: null };
      state.refreshFails = false;
      state.calls.length = 0;
    },
    signedOut() {
      state.session = null;
    },
    failNextSignIn(error: SignInResult["error"]) {
      state.signInResult = { error };
    },
  };
}

type FakeAuth = ReturnType<typeof createFakeAuth>;
const shared = globalThis as typeof globalThis & { accountableFakeAuth?: FakeAuth };

/** One double for the whole test file, even across vi.resetModules(). */
export const fakeAuth: FakeAuth = (shared.accountableFakeAuth ??= createFakeAuth());
