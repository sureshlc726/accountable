// The signed-in session, as Supabase reports it.
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { takeSignOutOnPurpose } from "./signOut";
import { authClient } from "./supabase";

export type SessionState = {
  /** False until Supabase has read the session from the browser's storage. */
  known: boolean;
  session: Session | null;
  /** The session ended without the person signing out: renewing it failed (R-AUTH-4). */
  ended: boolean;
};

const UNKNOWN: SessionState = { known: false, session: null, ended: false };

function next(state: SessionState, session: Session | null, onPurpose: boolean): SessionState {
  if (session) return { known: true, session, ended: false };
  const ranOut = state.session !== null && !onPurpose;
  return { known: true, session: null, ended: state.ended || ranOut };
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>(UNKNOWN);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let stopped = false;
    authClient().then(
      (auth) => {
        if (stopped) return;
        const { data } = auth.onAuthStateChange((_event, session) => {
          // Read outside the state update, which React may run twice.
          const onPurpose = session ? false : takeSignOutOnPurpose();
          setState((now) => next(now, session, onPurpose));
        });
        unsubscribe = () => data.subscription.unsubscribe();
      },
      // No config, so no Supabase: show the sign-in screen, which says it can't reach it.
      () => !stopped && setState((now) => next(now, null, false)),
    );
    return () => {
      stopped = true;
      unsubscribe?.();
    };
  }, []);

  return state;
}
