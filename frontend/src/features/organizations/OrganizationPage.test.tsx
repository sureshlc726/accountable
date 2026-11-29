import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { OrganizationDetail } from "../../api/types";
import { contact, deal, organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { OrganizationPage } from "./OrganizationPage";

function organizationDetail(over: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return { ...organization(), contacts: [], deals: [], ...over };
}

const northwind = organizationDetail({
  id: 7,
  name: "Northwind Ltd",
  industry: "Retail",
  website: "www.northwind.example.com",
  notes: "Prefers email",
  contact_count: 2,
  deal_count: 2,
  open_deal_count: 2,
  open_value_cents: 9_850_000,
  contacts: [
    contact({ id: 11, name: "Ana Ruiz", job_title: "Buyer", status: "customer", organization_id: 7 }),
    contact({ id: 12, name: "Ben Okafor", email: "ben@northwind.example.com", status: "lead", organization_id: 7 }),
  ],
  deals: [
    deal({ id: 21, name: "POS rollout", stage: "proposal", value_cents: 4_850_000, close_date: "2026-11-01" }),
    deal({ id: 22, name: "Loyalty app", stage: "qualified", value_cents: 5_000_000, close_date: "2027-02-01" }),
  ],
});

function showPage(
  detail: OrganizationDetail | (() => unknown),
  routes: Record<string, (call: ApiCall) => unknown> = {},
) {
  const calls = mockApi({
    "GET /api/organizations/:id": typeof detail === "function" ? detail : () => detail,
    "GET /api/organizations": () => [northwind],
    "GET /api/contacts": () => [],
    ...routes,
  });
  const view = renderWithApp(
    <>
      <OrganizationPage />
      <Toaster />
    </>,
    { path: "/organizations/:id", at: "/organizations/7" },
  );
  return { calls, user: userEvent.setup(), ...view };
}

const detailsOf = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling;

test("shows the organization's details, its contacts and its deals (R-PAGE-1)", async () => {
  showPage(northwind);
  expect(await screen.findByRole("heading", { level: 1, name: "Northwind Ltd" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Organizations / Northwind Ltd");
  expect(detailsOf("Website")).toHaveTextContent("www.northwind.example.com");
  expect(detailsOf("Open deals")).toHaveTextContent("2");
  expect(detailsOf("Open value")).toHaveTextContent("US$98,500");
  expect(detailsOf("Notes")).toHaveTextContent("Prefers email");

  const contacts = within(screen.getByRole("region", { name: "Contacts" }));
  expect(contacts.getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/11");
  expect(contacts.getByText("Buyer")).toBeInTheDocument();
  expect(contacts.getByText("ben@northwind.example.com")).toBeInTheDocument();
  expect(contacts.getByText("Customer")).toBeInTheDocument();

  const deals = within(screen.getByRole("region", { name: "Deals" }));
  expect(deals.getByRole("link", { name: "POS rollout" })).toHaveAttribute("href", "/deals/21");
  expect(deals.getByText("Proposal")).toBeInTheDocument();
  expect(deals.getByText("US$48,500")).toBeInTheDocument();
});

test("a deal past its close date is marked Late, and one still ahead is not (R-REC-4)", async () => {
  showPage(northwind);
  const deals = within(await screen.findByRole("region", { name: "Deals" }));
  const late = deals.getByRole("link", { name: "POS rollout" }).closest("li")!;
  const onTime = deals.getByRole("link", { name: "Loyalty app" }).closest("li")!;
  expect(within(late).getByText("Late")).toBeInTheDocument();
  expect(within(onTime).queryByText("Late")).not.toBeInTheDocument();
});

test("an organization with nothing linked says so, and shows a dash for blank details", async () => {
  showPage(organizationDetail({ id: 7, name: "Quiet Co", industry: null, website: null, notes: null }));
  await screen.findByRole("heading", { level: 1, name: "Quiet Co" });
  expect(screen.getByText("No contacts yet")).toBeInTheDocument();
  expect(screen.getByText("No deals yet")).toBeInTheDocument();
  expect(detailsOf("Industry")).toHaveTextContent("—");
  expect(detailsOf("Website")).toHaveTextContent("—");
});

test("an organization that no longer exists shows a not-found page", async () => {
  showPage(() => Response.json({ detail: "Not found" }, { status: 404 }));
  expect(await screen.findByRole("heading", { name: "Organization not found" })).toBeInTheDocument();
});

test("a failed load shows a plain message", async () => {
  showPage(() => Response.json({ detail: "boom" }, { status: 500 }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this page");
});

test("Edit opens the form filled in with the organization, and Cancel closes it (R-PAGE-1)", async () => {
  const { user } = showPage(northwind);
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Northwind Ltd");

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Add contact opens a contact form with this organization already filled in (R-PAGE-1)", async () => {
  const { calls, user } = showPage(northwind, { "POST /api/contacts": () => contact({ id: 13 }) });
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  const dialog = await screen.findByRole("dialog", { name: "Add contact" });
  expect(await within(dialog).findByRole("button", { name: "Organization" })).toHaveTextContent("Northwind Ltd");

  await user.type(within(dialog).getByLabelText("Name"), "Chloe Park");
  await user.click(within(dialog).getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const saved = calls.find((c) => c.method === "POST");
  expect(saved).toMatchObject({ path: "/api/contacts", body: { name: "Chloe Park", organization_id: 7 } });
});

test("Add deal opens a deal form with this organization already filled in (R-PAGE-1)", async () => {
  const { calls, user } = showPage(northwind, { "POST /api/deals": () => deal({ id: 23 }) });
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });

  await user.type(within(dialog).getByLabelText("Name"), "Gift cards");
  await user.type(within(dialog).getByLabelText("Value (US$)"), "8000");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const saved = calls.find((c) => c.method === "POST");
  expect(saved).toMatchObject({ path: "/api/deals", body: { name: "Gift cards", organization_id: 7 } });
});

test("Delete asks first, says what is kept, then goes back to the organizations list (R-DEL-1)", async () => {
  const { calls, user, router } = showPage(northwind, { "DELETE /api/organizations/:id": () => undefined });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Northwind Ltd?" });
  expect(confirm).toHaveTextContent("Its 2 contacts and 2 deals will be kept, with no organization.");

  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/organizations"));
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([
    { method: "DELETE", path: "/api/organizations/7", body: undefined },
  ]);
});

test("a failed delete says so and stays on the page", async () => {
  const { user, router } = showPage(northwind, {
    "DELETE /api/organizations/:id": () => Response.json({ detail: "boom" }, { status: 500 }),
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Northwind Ltd?" });
  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Couldn't delete the organization. Try again.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/organizations/7");

  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("the details panel says who added the organization and who last changed it (R-AUTH-9)", async () => {
  showPage({
    ...northwind,
    created_at: "2026-11-03T12:00:00Z",
    created_by_name: "Ana Ruiz",
    updated_at: "2026-11-20T12:00:00Z",
    updated_by_name: "Ben Ode",
  });
  expect(
    await screen.findByText("Added by Ana Ruiz on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026"),
  ).toBeInTheDocument();
});
