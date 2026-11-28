import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderWithApp } from "../test/render";
import { TopBar } from "./TopBar";

function renderTopBar(at: string) {
  mockApi({});
  const onAddDeal = vi.fn();
  const view = renderWithApp(<TopBar onAddDeal={onAddDeal} />, { path: "*", at });
  return { ...view, onAddDeal, nav: screen.getByRole("navigation", { name: "Sections" }) };
}

test("links to the five sections, in order", () => {
  const { nav } = renderTopBar("/");
  const links = within(nav).getAllByRole("link");
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Dashboard", "/"],
    ["Organizations", "/organizations"],
    ["Contacts", "/contacts"],
    ["Deals", "/deals"],
    ["Pipeline", "/pipeline"],
  ]);
});

test("marks the section you're in, including on a record's page", () => {
  const { nav } = renderTopBar("/deals/5");
  expect(within(nav).getByRole("link", { name: "Deals" })).toHaveAttribute("aria-current", "page");
  // The dashboard is only current on its own page, not on every page under "/".
  expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("the wordmark goes to the dashboard", async () => {
  const { router } = renderTopBar("/contacts");
  await userEvent.click(screen.getByRole("link", { name: "Accountable, dashboard" }));
  expect(router.state.location.pathname).toBe("/");
});

test("Add deal asks for a new deal from any page", async () => {
  const { onAddDeal } = renderTopBar("/contacts");
  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  expect(onAddDeal).toHaveBeenCalledTimes(1);
});

test("the mode toggle sits between the sections and Add deal", () => {
  const { nav } = renderTopBar("/");
  const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
  const addDeal = screen.getByRole("button", { name: "Add deal" });
  expect(nav.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(toggle.compareDocumentPosition(addDeal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
