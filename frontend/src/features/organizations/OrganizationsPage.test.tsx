import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { Organization } from "../../api/types";
import { organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

const northwind = organization({
  id: 1,
  name: "Northwind Ltd",
  industry: "Retail",
  website: "www.northwind.example.com",
  contact_count: 3,
  deal_count: 2,
  open_deal_count: 2,
  open_value_cents: 12_400_000,
});
const acme = organization({ id: 2, name: "Acme Corp", industry: "Logistics", website: null });
const fabrikam = organization({ id: 3, name: "Fabrikam", industry: null, website: "www.fabrikam.example.com" });
const companies = [northwind, acme, fabrikam];

function showPage(routes: Record<string, (call: ApiCall) => unknown> = {}) {
  const calls = mockApi({ "GET /api/organizations": () => companies, ...routes });
  const view = renderWithApp(
    <>
      <OrganizationsPage />
      <Toaster />
    </>,
    { path: "/organizations", at: "/organizations" },
  );
  return { calls, user: userEvent.setup(), ...view };
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr")!;

test("lists organizations by name with their industry, website, counts and open value (R-TBL-5)", async () => {
  showPage();
  expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
  await screen.findByRole("link", { name: "Northwind Ltd" });
  expect(names()).toEqual(["Acme Corp", "Fabrikam", "Northwind Ltd"]);

  const cells = within(rowOf("Northwind Ltd"))
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
  expect(cells).toEqual(expect.arrayContaining(["Retail", "www.northwind.example.com", "3", "2", "US$124,000"]));
});

test("clicking an organization's name opens its page (R-TBL-3)", async () => {
  const { user, router } = showPage();
  await user.click(await screen.findByRole("link", { name: "Acme Corp" }));
  expect(router.state.location.pathname).toBe("/organizations/2");
});

test("search matches name, industry and website, ignoring case (R-TBL-2)", async () => {
  const { user } = showPage();
  await screen.findByRole("link", { name: "Northwind Ltd" });
  const search = screen.getByPlaceholderText("Search organizations");

  await user.type(search, "LOGISTICS");
  expect(names()).toEqual(["Acme Corp"]);

  await user.clear(search);
  await user.type(search, "fabrikam.example");
  expect(names()).toEqual(["Fabrikam"]);
});

test("Add organization opens an empty form and saves a new organization (R-TBL-1, R-REC-1)", async () => {
  const { calls, user } = showPage({ "POST /api/organizations": () => organization({ id: 4, name: "Contoso" }) });
  await user.click(await screen.findByRole("button", { name: "Add organization" }));
  const dialog = await screen.findByRole("dialog", { name: "Add organization" });
  await user.type(within(dialog).getByLabelText("Name"), "Contoso");
  await user.click(within(dialog).getByRole("button", { name: "Save organization" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.filter((c) => c.method === "POST")).toEqual([
    {
      method: "POST",
      path: "/api/organizations",
      body: { name: "Contoso", website: null, industry: null, notes: null },
    },
  ]);
  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
});

test("Edit opens the form filled in with that organization, and Cancel closes it", async () => {
  const { user } = showPage();
  await user.click(await screen.findByRole("button", { name: "Edit Northwind Ltd" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Northwind Ltd");
  expect(within(dialog).getByLabelText("Website")).toHaveValue("www.northwind.example.com");

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting asks first, says the contacts and deals are kept, then removes the row (R-DEL-1)", async () => {
  let remaining: Organization[] = companies;
  const { calls, user } = showPage({
    "GET /api/organizations": () => remaining,
    "DELETE /api/organizations/:id": () => {
      remaining = remaining.filter((o) => o.id !== northwind.id);
      return undefined;
    },
  });
  await user.click(await screen.findByRole("button", { name: "Delete Northwind Ltd" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Northwind Ltd?" });
  expect(confirm).toHaveTextContent("Its 3 contacts and 2 deals will be kept, with no organization.");

  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([
    { method: "DELETE", path: "/api/organizations/1", body: undefined },
  ]);
  await waitFor(() => expect(names()).toEqual(["Acme Corp", "Fabrikam"]));
  expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
});

test("a failed delete says so and keeps the confirmation open", async () => {
  const { user } = showPage({
    "DELETE /api/organizations/:id": () => Response.json({ detail: "Server error" }, { status: 500 }),
  });
  await user.click(await screen.findByRole("button", { name: "Delete Acme Corp" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Acme Corp?" });
  expect(confirm).toHaveTextContent("It has no contacts or deals.");

  await user.click(within(confirm).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Couldn't delete the organization. Try again.")).toBeInTheDocument();
  expect(screen.getByRole("alertdialog", { name: "Delete Acme Corp?" })).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(names()).toEqual(["Acme Corp", "Fabrikam", "Northwind Ltd"]);
});

test("shows a loading panel, then a plain message if the list can't load", async () => {
  showPage({ "GET /api/organizations": () => Response.json({ detail: "boom" }, { status: 500 }) });
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load organizations. Try again.");
});
