import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderWithApp } from "../test/render";
import { TopBar } from "./TopBar";

function renderTopBar(at: string) {
  mockApi({ "GET /api/me": () => ({ id: "user-ana", email: "ana@example.com", name: "Ana Ruiz" }) });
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

test("search, Add deal and then the initials, at the right end; no mode button (R-AUTH-7)", async () => {
  const { nav } = renderTopBar("/");
  const search = screen.getByPlaceholderText("Search");
  const addDeal = screen.getByRole("button", { name: "Add deal" });
  const account = await screen.findByRole("button", { name: "Your account, Ana Ruiz" });
  expect(nav.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(search.compareDocumentPosition(addDeal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(addDeal.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(account).toHaveTextContent("AR");
  expect(screen.queryByRole("button", { name: /Switch to/ })).not.toBeInTheDocument();
});

test("the search box is in the bar on every page (R-SRCH-1)", () => {
  renderTopBar("/deals/5");
  expect(screen.getByRole("banner")).toContainElement(screen.getByPlaceholderText("Search"));
});
