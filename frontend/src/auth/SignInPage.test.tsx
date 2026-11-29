import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAuth } from "../test/auth";
import { SignInPage } from "./SignInPage";

function setup(props: { ended?: boolean } = {}) {
  render(<SignInPage {...props} />);
  return userEvent.setup();
}

async function fillIn(user: ReturnType<typeof userEvent.setup>, email = "sam@example.com", password = "secret") {
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
}

test("the email field is focused first, under the wordmark and tagline", () => {
  setup();
  expect(screen.getByRole("heading", { name: "Accountable" })).toBeInTheDocument();
  expect(screen.getByText("Your customers and sales, in one place")).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveFocus();
  expect(screen.getByText("Accounts are added by your team's admin.")).toBeInTheDocument();
});

test("empty fields say what's missing, under each field, as alerts (R-AUTH-3)", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  const alerts = screen.getAllByRole("alert").map((alert) => alert.textContent);
  expect(alerts).toEqual(["Enter your email", "Enter your password"]);
  expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  expect(fakeAuth.state.calls).toEqual([]);
});

test.each([
  [{ status: 400, code: "invalid_credentials" }, "That email and password don't match"],
  [{ status: 429, code: "over_request_rate_limit" }, "Too many tries. Wait a minute and try again"],
  [{ status: 0, code: undefined }, "Couldn't reach the sign-in service. Check your connection and try again"],
])("Supabase's %o shows %s (R-AUTH-3)", async (error, message) => {
  fakeAuth.failNextSignIn({ ...error, message: "from Supabase", name: "AuthApiError" });
  const user = setup();
  await fillIn(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
});

test("Enter signs in, trimming the email", async () => {
  const user = setup();
  await fillIn(user, "  sam@example.com ", "secret{Enter}");
  expect(fakeAuth.state.calls).toEqual(["signInWithPassword sam@example.com secret"]);
});

test("while it waits it reads Signing in… and can't be pressed again", async () => {
  let finish: (value: { error: null }) => void = () => undefined;
  vi.spyOn(fakeAuth.client, "signInWithPassword").mockReturnValue(
    new Promise((resolve) => {
      finish = resolve as typeof finish;
    }) as ReturnType<typeof fakeAuth.client.signInWithPassword>,
  );
  const user = setup();
  await fillIn(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  const waiting = screen.getByRole("button", { name: "Signing in…" });
  expect(waiting).toBeDisabled();
  await user.click(waiting);
  expect(fakeAuth.client.signInWithPassword).toHaveBeenCalledTimes(1);
  finish({ error: null });
});

test("a session that ran out says so before anything is typed (R-AUTH-4)", () => {
  setup({ ended: true });
  expect(screen.getByRole("alert")).toHaveTextContent("Your session ended. Sign in again");
});
