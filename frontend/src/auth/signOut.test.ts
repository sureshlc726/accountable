import { QueryClient } from "@tanstack/react-query";
import { fakeAuth } from "../test/auth";
import { signOut, takeSignOutOnPurpose } from "./signOut";

test("signs out in this browser only and forgets every fetched piece of data (R-AUTH-8)", async () => {
  const client = new QueryClient();
  client.setQueryData(["deals"], [{ id: 1 }]);
  client.setQueryData(["meta"], { today: "2026-11-27" });

  await signOut(client);

  expect(fakeAuth.state.calls).toEqual(["signOut local"]);
  expect(client.getQueryCache().getAll()).toEqual([]);
});

test("a chosen sign-out is told apart from a session that ran out, once", async () => {
  const seen: boolean[] = [];
  fakeAuth.client.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") seen.push(takeSignOutOnPurpose(), takeSignOutOnPurpose());
  });
  await signOut(new QueryClient());
  expect(seen).toEqual([true, false]);
  expect(takeSignOutOnPurpose()).toBe(false);
});
