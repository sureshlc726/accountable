import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { deal, organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { DealsPage } from "./DealsPage";

const deals = [
  deal({
    id: 1,
    name: "Fleet telematics",
    stage: "proposal",
    close_date: "2027-02-01",
    organization_id: 3,
    organization_name: "Halvorsen Freight",
    contact_id: 7,
    contact_name: "Ana Ruiz",
    activity_count: 2,
  }),
  deal({
    id: 2,
    name: "POS rollout",
    stage: "negotiation",
    close_date: "2026-11-01",
    is_late: true,
    organization_id: 4,
    organization_name: "Brightwell Clinics",
    contact_id: 8,
    contact_name: "Ben Okafor",
  }),
  deal({ id: 3, name: "Clinic portal", stage: "new", close_date: null }),
];

function renderDealsPage(routes: Record<string, (call: ApiCall) => unknown> = {}) {
  const calls = mockApi({
    "GET /api/deals": () => deals,
    "GET /api/organizations": () => [organization({ id: 3, name: "Halvorsen Freight" })],
    "GET /api/contacts": () => [],
    ...routes,
  });
  renderWithApp(
    <>
      <DealsPage />
      <Toaster />
    </>,
    { path: "/deals", at: "/deals" },
  );
  return { calls, user: userEvent.setup() };
}

const dealNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

const rowOf = (name: string) => screen.getByRole("row", { name: new RegExp(name) });

test("lists deals by close date, soonest first, with no date last (R-TBL-5)", async () => {
  renderDealsPage();
  expect(await screen.findByRole("link", { name: "Fleet telematics" })).toBeInTheDocument();
  expect(dealNames()).toEqual(["POS rollout", "Fleet telematics", "Clinic portal"]);
  expect(screen.getByText("Showing 1–3 of 3")).toBeInTheDocument();
});

test("sorting by stage follows the pipeline order, not the alphabet (R-TBL-1)", async () => {
  const { user } = renderDealsPage();
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: /Stage/ }));
  expect(dealNames()).toEqual(["Clinic portal", "Fleet telematics", "POS rollout"]);
  await user.click(screen.getByRole("button", { name: /Stage/ }));
  expect(dealNames()).toEqual(["POS rollout", "Fleet telematics", "Clinic portal"]);
});

test("sorting by organization or main contact goes A–Z (R-TBL-1)", async () => {
  const { user } = renderDealsPage();
  await screen.findByRole("link", { name: "Fleet telematics" });
  const withOrganization = () => dealNames().filter((name) => name !== "Clinic portal");
  await user.click(screen.getByRole("button", { name: /Organization/ }));
  expect(withOrganization()).toEqual(["POS rollout", "Fleet telematics"]);
  await user.click(screen.getByRole("button", { name: /Main contact/ }));
  expect(withOrganization()).toEqual(["Fleet telematics", "POS rollout"]);
});

test("each deal shows its stage, value, probability, organization and contact as links (R-TBL-3)", async () => {
  renderDealsPage();
  await screen.findByRole("link", { name: "Fleet telematics" });
  const row = rowOf("Fleet telematics");
  expect(within(row).getByRole("link", { name: "Fleet telematics" })).toHaveAttribute("href", "/deals/1");
  expect(within(row).getByText("Proposal")).toBeInTheDocument();
  expect(within(row).getByText("US$48,500")).toBeInTheDocument();
  expect(within(row).getByText("10%")).toBeInTheDocument();
  expect(within(row).getByText("1 Feb 2027")).toBeInTheDocument();
  expect(within(row).getByRole("link", { name: "Halvorsen Freight" })).toHaveAttribute("href", "/organizations/3");
  expect(within(row).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
  expect(within(rowOf("Clinic portal")).getAllByText("—")).toHaveLength(3);
});

test("a late deal's close date carries a Late label (R-TBL-6)", async () => {
  renderDealsPage();
  await screen.findByRole("link", { name: "POS rollout" });
  expect(within(rowOf("POS rollout")).getByText("Late")).toBeInTheDocument();
  expect(within(rowOf("Fleet telematics")).queryByText("Late")).not.toBeInTheDocument();
});

test("search matches the deal, its organization or its contact (R-TBL-2)", async () => {
  const { user } = renderDealsPage();
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.type(screen.getByPlaceholderText("Search deals"), "halvorsen");
  expect(dealNames()).toEqual(["Fleet telematics"]);
});

test("Add deal opens an empty deal form, which closes once the deal is saved", async () => {
  const { calls, user } = renderDealsPage({ "POST /api/deals": () => deal({ id: 9, name: "Kiosk refresh" }) });
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("");
  await user.type(within(dialog).getByLabelText("Name"), "Kiosk refresh");
  await user.type(within(dialog).getByLabelText("Value (US$)"), "5000");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls).toContainEqual(expect.objectContaining({ method: "POST", path: "/api/deals" }));
});

test("Edit opens the form filled in, and a refused save says why", async () => {
  const { calls, user } = renderDealsPage({
    "PATCH /api/deals/:id": () => Response.json({ detail: "That name is taken" }, { status: 422 }),
  });
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Edit Fleet telematics" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Fleet telematics");
  await waitFor(() => expect(within(dialog).getByLabelText("Organization")).toHaveTextContent("Halvorsen Freight"));
  await user.type(within(dialog).getByLabelText("Name"), " 2");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("That name is taken");
  expect(calls).toContainEqual({ method: "PATCH", path: "/api/deals/1", body: { name: "Fleet telematics 2" } });
});

test("Delete asks first, says what goes with the deal, then deletes it", async () => {
  const { calls, user } = renderDealsPage({ "DELETE /api/deals/:id": () => undefined });
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete Fleet telematics" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Fleet telematics?" });
  expect(dialog).toHaveTextContent("Its 2 activities and its stage history will be deleted with it.");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(calls).toContainEqual({ method: "DELETE", path: "/api/deals/1", body: undefined });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("when deleting fails, the dialog stays open and a message explains why", async () => {
  const { user } = renderDealsPage({
    "DELETE /api/deals/:id": () => Response.json({ detail: "boom" }, { status: 500 }),
  });
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete POS rollout" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete POS rollout?" });
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument();
  expect(screen.getByRole("alertdialog", { name: "Delete POS rollout?" })).toBeInTheDocument();
});

test("Cancel closes the delete dialog without deleting", async () => {
  const { calls, user } = renderDealsPage();
  await screen.findByRole("link", { name: "Fleet telematics" });
  await user.click(screen.getByRole("button", { name: "Delete Clinic portal" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.filter((call) => call.method === "DELETE")).toEqual([]);
});

test("shows a loading panel, then a plain message if the deals can't be loaded", async () => {
  renderDealsPage({ "GET /api/deals": () => Response.json({ detail: "boom" }, { status: 500 }) });
  expect(screen.getByRole("heading", { name: "Deals" })).toBeInTheDocument();
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load deals. Try again.");
});
