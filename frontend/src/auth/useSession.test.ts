import { QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { fakeAuth, makeSession } from "../test/auth";
import { signOut } from "./signOut";
import { useSession } from "./useSession";

test("unknown at first, then the session from storage", async () => {
  const { result } = renderHook(() => useSession());
  expect(result.current.known).toBe(false);
  await waitFor(() => expect(result.current.known).toBe(true));
  expect(result.current.session?.access_token).toBe("test-access-token");
  expect(result.current.ended).toBe(false);
});

test("nobody signed in is known, with no session and nothing ended", async () => {
  fakeAuth.signedOut();
  const { result } = renderHook(() => useSession());
  await waitFor(() => expect(result.current.known).toBe(true));
  expect(result.current).toMatchObject({ session: null, ended: false });
});

test("a renewal that failed ends the session (R-AUTH-4)", async () => {
  const { result } = renderHook(() => useSession());
  await waitFor(() => expect(result.current.session).not.toBeNull());
  act(() => fakeAuth.emit("SIGNED_OUT", null));
  expect(result.current).toMatchObject({ session: null, ended: true });

  act(() => fakeAuth.emit("SIGNED_IN", makeSession()));
  expect(result.current.ended).toBe(false);
});

test("signing out on purpose isn't a session that ended", async () => {
  const { result } = renderHook(() => useSession());
  await waitFor(() => expect(result.current.session).not.toBeNull());
  await act(() => signOut(new QueryClient()));
  expect(result.current).toMatchObject({ session: null, ended: false });
});

test("a renewed token replaces the session", async () => {
  const { result } = renderHook(() => useSession());
  await waitFor(() => expect(result.current.session).not.toBeNull());
  act(() => fakeAuth.emit("TOKEN_REFRESHED", makeSession("newer")));
  expect(result.current.session?.access_token).toBe("newer");
});
