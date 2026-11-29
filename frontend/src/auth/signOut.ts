// Signing out (R-AUTH-8): ends the session in this browser only, then forgets every
// piece of data the app has fetched.
import type { QueryClient } from "@tanstack/react-query";
import { authClient } from "./supabase";

let signingOutOnPurpose = false;

/** True once, after the person chose to sign out, so a session that simply ran out can
 * be told apart from it ("Your session ended. Sign in again"). */
export function takeSignOutOnPurpose(): boolean {
  const onPurpose = signingOutOnPurpose;
  signingOutOnPurpose = false;
  return onPurpose;
}

export async function signOut(queryClient: QueryClient): Promise<void> {
  const auth = await authClient();
  signingOutOnPurpose = true;
  try {
    await auth.signOut({ scope: "local" });
  } finally {
    // Supabase tells its listeners during signOut, so nothing is left to read after it.
    signingOutOnPurpose = false;
  }
  queryClient.clear();
}
