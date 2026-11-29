import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAuth } from "../test/auth";
import { mockApi, TEST_META } from "../test/render";
import { AuthGate } from "./AuthGate";

function mockBackend() {
  return mockApi({
    "GET /api/meta": () => TEST_META,
    "GET /api/organizations": () => [],
    "GET /api/contacts": () => [],
    "GET /api/deals": () => [],
  });
}

/** The whole app at an address, as the browser would load it. */
async function startAppAt(path: string) {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { App } = await import("../App");
  render(<App />);
  return userEvent.setup();
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Email"), "sam@example.com");
  await user.type(screen.getByLabelText("Password"), "a-password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

test("shows an empty page until the session has been read", async () => {
  const client = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={client}>
      <AuthGate>
        <p>The app</p>
      </AuthGate>
    </QueryClientProvider>,
  );
  expect(container).toBeEmptyDOMElement();
  expect(await screen.findByText("The app")).toBeInTheDocument();
});

test.each(["/", "/organizations", "/contacts/4", "/deals", "/pipeline", "/no-such-page"])(
  "signed out, %s shows the sign-in screen and keeps its address (R-AUTH-1)",
  async (path) => {
    fakeAuth.signedOut();
    const calls = mockBackend();
    await startAppAt(path);
    expect(await screen.findByRole("heading", { name: "Accountable" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
    expect(calls).toEqual([]);
  },
);

test("after signing in, the page that was asked for shows", async () => {
  fakeAuth.signedOut();
  mockBackend();
  const user = await startAppAt("/organizations");
  await signIn(user);
  expect(await screen.findByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
  expect(fakeAuth.state.calls).toContain("signInWithPassword sam@example.com a-password");
});

test("when the session can't be renewed, the sign-in screen says so and the page comes back after (R-AUTH-4)", async () => {
  mockBackend();
  const user = await startAppAt("/contacts");
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();

  act(() => fakeAuth.emit("SIGNED_OUT", null));

  expect(await screen.findByRole("alert")).toHaveTextContent("Your session ended. Sign in again");
  await signIn(user);
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
});

test("signing out leaves nothing fetched behind", async () => {
  const client = new QueryClient();
  client.setQueryData(["organizations"], [{ id: 1 }]);
  render(
    <QueryClientProvider client={client}>
      <AuthGate>
        <p>The app</p>
      </AuthGate>
    </QueryClientProvider>,
  );
  await screen.findByText("The app");
  act(() => fakeAuth.emit("SIGNED_OUT", null));
  await screen.findByRole("button", { name: "Sign in" });
  expect(client.getQueryData(["organizations"])).toBeUndefined();
});
