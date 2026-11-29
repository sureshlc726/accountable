import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { SignInPage } from "./SignInPage";
import { useSession } from "./useSession";

/** The sign-in screen while nobody is signed in, the app once someone is (R-AUTH-1).
 * The address is left alone, so the page that was asked for shows after signing in. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { known, session, ended } = useSession();
  const queryClient = useQueryClient();
  const signedOut = known && !session;

  useEffect(() => {
    // Nothing fetched while signed in stays behind once the session is gone.
    if (signedOut) queryClient.clear();
  }, [signedOut, queryClient]);

  // An empty page for the moment it takes to read the session from storage.
  if (!known) return null;
  if (!session) return <SignInPage ended={ended} />;
  return children;
}
