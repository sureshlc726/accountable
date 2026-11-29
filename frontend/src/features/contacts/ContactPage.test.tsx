import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { ContactDetail, TimelineEntry } from "../../api/types";
import { activity, activityEntry, contact, deal, organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { ContactPage } from "./ContactPage";

function contactDetail(over: Partial<ContactDetail> = {}): ContactDetail {
  return { ...contact(), deals: [], ...over };
}

const ana = contactDetail({
  id: 5,
  name: "Ana Ruiz",
  status: "customer",
  job_title: "Head of Buying",
  email: "ana@northwind.example.com",
  phone: "+1 555 0100",
  organization_id: 7,
  organization_name: "Northwind Ltd",
  deal_count: 2,
  activity_count: 1,
  deals: [
    deal({ id: 21, name: "POS rollout", stage: "negotiation", value_cents: 4_850_000, close_date: "2026-10-31" }),
    deal({ id: 22, name: "Loyalty app", stage: "won", value_cents: 2_000_000, close_date: "2026-10-01" }),
  ],
});

const timeline: TimelineEntry[] = [activityEntry(activity({ id: 31, description: "Demo of the new tills" }))];

function showPage(detail: ContactDetail | (() => unknown), routes: Record<string, (call: ApiCall) => unknown> = {}) {
  const calls = mockApi({
    "GET /api/contacts/:id": typeof detail === "function" ? detail : () => detail,
    "GET /api/contacts/:id/timeline": () => timeline,
    "GET /api/organizations": () => [organization({ id: 7, name: "Northwind Ltd" })],
    "GET /api/contacts": () => [],
    ...routes,
  });
  const view = renderWithApp(
    <>
      <ContactPage />
      <Toaster />
    </>,
    { path: "/contacts/:id", at: "/contacts/5" },
  );
  return { calls, user: userEvent.setup(), ...view };
}

const detailsOf = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;

test("shows the contact's details with a link to their organization (R-PAGE-2)", async () => {
  showPage(ana);
  expect(await screen.findByRole("heading", { level: 1, name: "Ana Ruiz" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Contacts / Ana Ruiz");
  expect(screen.getAllByText("Customer")[0]).toBeInTheDocument();
  expect(within(detailsOf("Organization")).getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute(
    "href",
    "/organizations/7",
  );
  expect(detailsOf("Job title")).toHaveTextContent("Head of Buying");
  expect(within(detailsOf("Email")).getByRole("link", { name: "ana@northwind.example.com" })).toHaveAttribute(
    "href",
    "mailto:ana@northwind.example.com",
  );
  expect(detailsOf("Phone")).toHaveTextContent("+1 555 0100");
});

test("lists the deals where they're the main contact, marking only open ones past their date as Late (R-PAGE-2, R-REC-4)", async () => {
  showPage(ana);
  const deals = within(await screen.findByRole("region", { name: "Deals" }));
  const late = deals.getByRole("link", { name: "POS rollout" }).closest("li")!;
  const won = deals.getByRole("link", { name: "Loyalty app" }).closest("li")!;
  expect(deals.getByRole("link", { name: "POS rollout" })).toHaveAttribute("href", "/deals/21");
  expect(within(late).getByText("Negotiation")).toBeInTheDocument();
  expect(within(late).getByText("Late")).toBeInTheDocument();
  expect(within(won).getByText("Won")).toBeInTheDocument();
  expect(within(won).queryByText("Late")).not.toBeInTheDocument();
});

test("shows the contact's timeline (R-PAGE-2)", async () => {
  showPage(ana);
  const panel = within(await screen.findByRole("region", { name: "Timeline" }));
  expect(panel.getByText("Demo of the new tills")).toBeInTheDocument();
});

test("a contact with no organization, email, phone or deals shows dashes and says there are no deals", async () => {
  showPage(contactDetail({ id: 5, name: "Dan Quinn" }));
  await screen.findByRole("heading", { level: 1, name: "Dan Quinn" });
  expect(detailsOf("Organization")).toHaveTextContent("—");
  expect(detailsOf("Email")).toHaveTextContent("—");
  expect(detailsOf("Phone")).toHaveTextContent("—");
  expect(screen.getByText("No deals yet")).toBeInTheDocument();
});

test("a contact that no longer exists shows a not-found page", async () => {
  showPage(() => Response.json({ detail: "Not found" }, { status: 404 }));
  expect(await screen.findByRole("heading", { name: "Contact not found" })).toBeInTheDocument();
});

test("a failed load shows a plain message", async () => {
  showPage(() => Response.json({ detail: "boom" }, { status: 500 }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this page");
});

test("Edit opens the form filled in with the contact, and Cancel closes it", async () => {
  const { user } = showPage(ana);
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Ana Ruiz");
  expect(within(dialog).getByLabelText("Email")).toHaveValue("ana@northwind.example.com");

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Add deal fills in the contact and their organization", async () => {
  const { calls, user } = showPage(ana, { "POST /api/deals": () => deal({ id: 23 }) });
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  await user.type(within(dialog).getByLabelText("Name"), "Gift cards");
  await user.type(within(dialog).getByLabelText("Value (US$)"), "8000");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.find((c) => c.method === "POST")).toMatchObject({
    path: "/api/deals",
    body: { name: "Gift cards", contact_id: 5, organization_id: 7 },
  });
});

test("Add deal for a contact with no organization leaves the organization empty", async () => {
  const { calls, user } = showPage(contactDetail({ id: 5, name: "Dan Quinn" }), {
    "POST /api/deals": () => deal({ id: 24 }),
  });
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  await user.type(within(dialog).getByLabelText("Name"), "Starter pack");
  await user.type(within(dialog).getByLabelText("Value (US$)"), "1200");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.find((c) => c.method === "POST")).toMatchObject({
    body: { name: "Starter pack", contact_id: 5, organization_id: null },
  });
});

test("Delete asks first, says what happens to deals and activities, then goes back to contacts (R-DEL-2)", async () => {
  const { calls, user, router } = showPage(ana, { "DELETE /api/contacts/:id": () => undefined });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Ana Ruiz?" });
  expect(confirm).toHaveTextContent(
    "The 2 deals where they're the main contact will be kept, with no main contact. The activity logged on them will be deleted.",
  );

  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/contacts"));
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([
    { method: "DELETE", path: "/api/contacts/5", body: undefined },
  ]);
});

test("a failed delete says so and stays on the page", async () => {
  const { user, router } = showPage(ana, {
    "DELETE /api/contacts/:id": () => Response.json({ detail: "boom" }, { status: 500 }),
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Ana Ruiz?" });
  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Couldn't delete the contact. Try again.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/contacts/5");

  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("the details panel says who added the contact, alone when nobody changed it since (R-AUTH-9)", async () => {
  showPage({
    ...ana,
    created_at: "2026-11-03T12:00:00Z",
    updated_at: "2026-11-03T12:00:00Z",
    created_by_name: "Ana Ruiz",
  });
  expect(await screen.findByText("Added by Ana Ruiz on 3 Nov 2026")).toBeInTheDocument();
});
