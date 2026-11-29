import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { Deal, TimelineEntry } from "../../api/types";
import { activity, activityEntry, deal } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { DealPage } from "./DealPage";

const fleet = deal({
  id: 5,
  name: "Fleet telematics",
  stage: "negotiation",
  value_cents: 12_400_000,
  probability: 75,
  close_date: "2026-11-20",
  is_late: true,
  organization_id: 3,
  organization_name: "Halvorsen Freight",
  contact_id: 7,
  contact_name: "Ana Ruiz",
  activity_count: 1,
});

const history: TimelineEntry[] = [
  activityEntry(activity({ id: 11, description: "Demo with the ops team", deal_id: 5, deal_name: "Fleet telematics" })),
];

function renderDealPage(routes: Record<string, (call: ApiCall) => unknown> = {}, shown: Deal = fleet) {
  const calls = mockApi({
    "GET /api/deals/:id": () => shown,
    "GET /api/deals/:id/timeline": () => history,
    "GET /api/organizations": () => [],
    "GET /api/contacts": () => [],
    "GET /api/deals": () => [shown],
    ...routes,
  });
  const app = renderWithApp(
    <>
      <DealPage />
      <Toaster />
    </>,
    { path: "/deals/:id", at: `/deals/${shown.id}` },
  );
  return { calls, router: app.router, user: userEvent.setup() };
}

const detail = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;

test("shows the deal's details, with expected revenue as value times probability (R-PAGE-3)", async () => {
  renderDealPage();
  expect(await screen.findByRole("heading", { level: 1, name: "Fleet telematics" })).toBeInTheDocument();
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole("link", { name: "Deals" }),
  ).toHaveAttribute("href", "/deals");
  expect(detail("Stage")).toHaveTextContent("Negotiation");
  expect(detail("Value")).toHaveTextContent("US$124,000");
  expect(detail("Probability")).toHaveTextContent("75%");
  expect(detail("Expected revenue")).toHaveTextContent("US$93,000");
  expect(detail("Close date")).toHaveTextContent("20 Nov 2026");
});

test("a late deal carries a Late label, and links to its organization and main contact (R-PAGE-3)", async () => {
  renderDealPage();
  await screen.findByRole("heading", { level: 1, name: "Fleet telematics" });
  expect(within(detail("Close date")).getByText("Late")).toBeInTheDocument();
  expect(within(detail("Organization")).getByRole("link", { name: "Halvorsen Freight" })).toHaveAttribute(
    "href",
    "/organizations/3",
  );
  expect(within(detail("Main contact")).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
});

test("a deal on time, with no organization or contact, shows dashes and no Late label", async () => {
  renderDealPage({}, deal({ id: 6, name: "Clinic portal" }));
  await screen.findByRole("heading", { level: 1, name: "Clinic portal" });
  expect(screen.queryByText("Late")).not.toBeInTheDocument();
  expect(detail("Organization")).toHaveTextContent("—");
  expect(detail("Main contact")).toHaveTextContent("—");
});

test("has a timeline of the deal's activities (R-PAGE-3)", async () => {
  renderDealPage();
  const timeline = await screen.findByRole("region", { name: "Timeline" });
  expect(within(timeline).getByText("Demo with the ops team")).toBeInTheDocument();
});

test("Edit opens the deal form filled in, and saving stays on the page", async () => {
  const { calls, router, user } = renderDealPage({ "PATCH /api/deals/:id": () => ({ ...fleet, probability: 80 }) });
  await screen.findByRole("heading", { level: 1, name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Fleet telematics");
  const probability = within(dialog).getByLabelText("Probability of close (%)");
  expect(probability).toHaveValue("75");
  await user.clear(probability);
  await user.type(probability, "80");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls).toContainEqual({ method: "PATCH", path: "/api/deals/5", body: { probability: 80 } });
  expect(router.state.location.pathname).toBe("/deals/5");
});

test("Delete asks first, then deletes the deal and goes back to the deals table", async () => {
  const { calls, router, user } = renderDealPage({ "DELETE /api/deals/:id": () => undefined });
  await screen.findByRole("heading", { level: 1, name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Fleet telematics?" });
  expect(dialog).toHaveTextContent("Its activity and its stage history will be deleted with it.");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/deals");
  expect(calls).toContainEqual({ method: "DELETE", path: "/api/deals/5", body: undefined });
});

test("when deleting fails, the page stays and a message explains why", async () => {
  const { router, user } = renderDealPage({
    "DELETE /api/deals/:id": () => Response.json({ detail: "boom" }, { status: 500 }),
  });
  await screen.findByRole("heading", { level: 1, name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/deals/5");
});

test("Cancel closes the delete dialog and keeps the deal", async () => {
  const { calls, user } = renderDealPage();
  await screen.findByRole("heading", { level: 1, name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.filter((call) => call.method === "DELETE")).toEqual([]);
});

test("a deal that no longer exists shows Deal not found", async () => {
  renderDealPage({ "GET /api/deals/:id": () => Response.json({ detail: "Not found" }, { status: 404 }) });
  expect(await screen.findByRole("heading", { name: "Deal not found" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});

test("shows a loading panel, then a plain message if the deal can't be loaded", async () => {
  renderDealPage({ "GET /api/deals/:id": () => Response.json({ detail: "boom" }, { status: 500 }) });
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the deal. Try again.");
});

test("the details panel says who added the deal and who last changed it (R-AUTH-9)", async () => {
  renderDealPage(
    {},
    {
      ...fleet,
      created_at: "2026-11-03T12:00:00Z",
      created_by_name: "Sample data",
      updated_at: "2026-11-20T12:00:00Z",
      updated_by_name: "Ben Ode",
    },
  );
  expect(
    await screen.findByText("Added by Sample data on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026"),
  ).toBeInTheDocument();
});
