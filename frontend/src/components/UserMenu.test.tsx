import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setChoice } from "../lib/theme";
import { fakeAuth } from "../test/auth";
import { mockApi, renderWithApp } from "../test/render";
import { UserMenu } from "./UserMenu";

const ANA = { id: "user-ana", email: "ana@example.com", name: "Ana Ruiz" };

function setup(me: typeof ANA = ANA) {
  mockApi({ "GET /api/me": () => me });
  const view = renderWithApp(<UserMenu />);
  return { ...view, user: userEvent.setup() };
}

const button = () => screen.findByRole("button", { name: "Your account, Ana Ruiz" });

beforeEach(() => {
  setChoice("light");
  localStorage.clear();
});

test("a round button with the person's initials, named for screen readers (R-AUTH-7)", async () => {
  setup();
  expect(await button()).toHaveTextContent("AR");
});

test("the menu shows the name with the email under it, and the theme in use checked", async () => {
  const { user } = setup();
  await user.click(await button());
  const menu = await screen.findByRole("menu");
  expect(within(menu).getByText("Ana Ruiz")).toBeInTheDocument();
  expect(within(menu).getByText("ana@example.com")).toBeInTheDocument();
  expect(within(menu).getByRole("menuitemradio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
  expect(within(menu).getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "false");
  expect(within(menu).getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "false");
  expect(within(menu).getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
});

test("someone with no display name shows as their email alone", async () => {
  const { user } = setup({ id: "user-casey", email: "casey@example.com", name: "casey@example.com" });
  const trigger = await screen.findByRole("button", { name: "Your account, casey@example.com" });
  expect(trigger).toHaveTextContent("C");
  await user.click(trigger);
  expect(within(await screen.findByRole("menu")).getAllByText("casey@example.com")).toHaveLength(1);
});

test("picking a theme applies it and keeps the menu open (R-MODE-2)", async () => {
  const { user } = setup();
  await user.click(await button());
  await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(screen.getByRole("menu")).toBeInTheDocument();
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
});

test("works with the keyboard: arrows move, Enter picks, Esc closes and gives focus back", async () => {
  const { user } = setup();
  const trigger = await button();
  trigger.focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("menu");
  // Opening from the keyboard puts focus on the first choice, Light.
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

test("Sign out signs out and closes the menu (R-AUTH-8)", async () => {
  const { user, client } = setup();
  client.setQueryData(["deals"], [{ id: 1 }]);
  await user.click(await button());
  await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
  expect(fakeAuth.state.calls).toEqual(["signOut local"]);
  expect(client.getQueryData(["deals"])).toBeUndefined();
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
