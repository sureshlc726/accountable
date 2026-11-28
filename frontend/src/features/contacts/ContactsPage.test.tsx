import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { contact } from "../../test/fixtures";
import { mockApi, renderWithApp } from "../../test/render";
import { ContactsPage } from "./ContactsPage";

const people = [
  contact({ id: 1, name: "Ana Ruiz", status: "lead", email: "ana@northwind.example.com" }),
  contact({ id: 2, name: "Ben Okafor", status: "customer", email: "ben@acme.example.com" }),
  contact({ id: 3, name: "Chloe Park", status: "customer", organization_name: "Northwind Ltd", organization_id: 1 }),
  contact({ id: 4, name: "Dan Quinn", status: "qualified" }),
];

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

test("status chips filter, and work together with search (R-TBL-4)", async () => {
  mockApi({ "GET /api/contacts": () => people, "GET /api/organizations": () => [] });
  const user = userEvent.setup();
  renderWithApp(<ContactsPage />, { path: "/contacts", at: "/contacts" });

  expect(await screen.findByText("Ana Ruiz")).toBeInTheDocument();
  expect(names()).toEqual(["Ana Ruiz", "Ben Okafor", "Chloe Park", "Dan Quinn"]);

  await user.click(screen.getByRole("button", { name: /Customer/ }));
  expect(names()).toEqual(["Ben Okafor", "Chloe Park"]);
  expect(screen.getByRole("button", { name: /Customer/ })).toHaveAttribute("aria-pressed", "true");

  await user.type(screen.getByPlaceholderText("Search contacts"), "northwind");
  expect(names()).toEqual(["Chloe Park"]);

  // Back to All: the search stays, so both Northwind matches show.
  await user.click(screen.getByRole("button", { name: /All/ }));
  expect(names()).toEqual(["Ana Ruiz", "Chloe Park"]);
});

const leads = Array.from({ length: 30 }, (_, i) =>
  contact({ id: i + 1, name: `Lead ${String(i + 1).padStart(2, "0")}`, status: "lead" }),
);

test("with a status filter on, opening Edit keeps the table on its page", async () => {
  mockApi({ "GET /api/contacts": () => leads, "GET /api/organizations": () => [] });
  const user = userEvent.setup();
  renderWithApp(<ContactsPage />, { path: "/contacts", at: "/contacts?status=lead" });
  await screen.findByText("Lead 01");
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Showing 26–30 of 30")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Edit Lead 27" }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(screen.getByText("Showing 26–30 of 30")).toBeInTheDocument();
});

test("changing the status filter goes back to page 1", async () => {
  const mixed = [
    ...leads,
    ...leads.map((c) => ({ ...c, id: c.id + 100, name: `Customer ${c.id}`, status: "customer" as const })),
  ];
  mockApi({ "GET /api/contacts": () => mixed, "GET /api/organizations": () => [] });
  const user = userEvent.setup();
  renderWithApp(<ContactsPage />, { path: "/contacts", at: "/contacts?status=lead" });
  await screen.findByText("Lead 01");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("button", { name: /Customer/ }));
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
});
