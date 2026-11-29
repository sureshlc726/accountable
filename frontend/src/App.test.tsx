import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Dashboard } from "./api/types";
import { mockApi, TEST_META } from "./test/render";

const EMPTY_DASHBOARD: Dashboard = {
  today: TEST_META.today,
  figures: {
    won_value_cents: 0,
    won_count: 0,
    lost_count: 0,
    open_value_cents: 0,
    open_count: 0,
    expected_revenue_cents: 0,
    win_rate: null,
    follow_ups_due: 0,
    follow_ups_overdue: 0,
  },
  // The backend always sends the last 12 months, even when nothing was won.
  months: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}-01`,
    revenue_won_cents: 0,
    won_count: 0,
    lost_count: 0,
  })),
  funnel: [],
  follow_ups: [],
  recent: [],
};

function mockBackend() {
  return mockApi({
    "GET /api/meta": () => TEST_META,
    "GET /api/dashboard": () => EMPTY_DASHBOARD,
    "GET /api/organizations": () => [],
    "GET /api/contacts": () => [],
    "GET /api/deals": () => [],
    "GET /api/me": () => ({ id: "user-sam", email: "sam@example.com", name: "Sam Okafor" }),
  });
}

/** The app's router reads the browser's address when the module loads, so each test loads a fresh copy. */
async function startAppAt(path: string) {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { App } = await import("./App");
  render(<App />);
  return userEvent.setup();
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

test("loads meta first, then opens on the dashboard dated with today from the API (R-REC-6)", async () => {
  const calls = mockBackend();
  await startAppAt("/");
  expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
  expect(screen.getByText("Friday 27 November 2026")).toBeInTheDocument();
  expect(calls[0]?.path).toBe("/api/meta");
});

test("the top bar moves between the five sections", async () => {
  mockBackend();
  const user = await startAppAt("/");
  const nav = await screen.findByRole("navigation", { name: "Sections" });
  for (const section of ["Organizations", "Contacts", "Deals", "Pipeline", "Dashboard"]) {
    await user.click(within(nav).getByRole("link", { name: section }));
    expect(await screen.findByRole("heading", { level: 1, name: section })).toBeInTheDocument();
  }
});

test("a section can be opened from its address", async () => {
  mockBackend();
  await startAppAt("/contacts");
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
});

test("an unknown address shows Page not found inside the app", async () => {
  mockBackend();
  await startAppAt("/no-such-page");
  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
});

test("toasts follow the theme chosen in the menu (R-MODE-4)", async () => {
  mockBackend();
  const user = await startAppAt("/");
  const { toast } = await import("sonner");
  await user.click(await screen.findByRole("button", { name: "Your account, Sam Okafor" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
  act(() => {
    toast("Deal saved");
  });
  expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  expect(document.querySelector("[data-sonner-toaster]")).toHaveAttribute("data-sonner-theme", "dark");

  await user.click(screen.getByRole("menuitemradio", { name: "Light" }));
  expect(document.querySelector("[data-sonner-toaster]")).toHaveAttribute("data-sonner-theme", "light");
});
