import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { contact, organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { ContactForm } from "./ContactForm";

const organizations = [organization({ id: 1, name: "Northwind Ltd" }), organization({ id: 2, name: "Acme Corp" })];

function setup(existing?: ReturnType<typeof contact>, saveResponse?: () => unknown) {
  const calls: ApiCall[] = mockApi({
    "GET /api/organizations": () => organizations,
    "POST /api/contacts": saveResponse ?? (() => contact({ id: 9 })),
    "PATCH /api/contacts/:id": saveResponse ?? (() => existing),
  });
  const onOpenChange = vi.fn();
  renderWithApp(<ContactForm open onOpenChange={onOpenChange} contact={existing} />);
  return { calls, onOpenChange, user: userEvent.setup() };
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");

test("name is required and a malformed email is refused, in plain words (R-REC-1)", async () => {
  const { calls, user } = setup();
  await user.type(screen.getByLabelText("Email"), "ana-at-northwind");
  await user.click(screen.getByRole("button", { name: "Save contact" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getByText("Enter a valid email address, such as name@example.com")).toBeInTheDocument();
  expect(saves(calls)).toEqual([]);
});

test("a new contact sends every field, with the organization picked from the list (R-REC-1)", async () => {
  const { calls, user, onOpenChange } = setup();
  expect(screen.getByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  await user.type(screen.getByLabelText("Name"), "  Ana Ruiz  ");
  await user.selectOptions(screen.getByLabelText("Status"), "qualified");
  await user.type(screen.getByLabelText("Job title"), "Buyer");
  await user.type(screen.getByLabelText("Email"), "ana@northwind.example.com");
  await user.click(screen.getByRole("button", { name: "Organization" }));
  await user.click(await screen.findByRole("option", { name: "Northwind Ltd" }));
  await user.click(screen.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(saves(calls)).toEqual([
    {
      method: "POST",
      path: "/api/contacts",
      body: {
        name: "Ana Ruiz",
        status: "qualified",
        email: "ana@northwind.example.com",
        phone: null,
        job_title: "Buyer",
        organization_id: 1,
      },
    },
  ]);
});

test("an edit starts from the contact and sends only what changed", async () => {
  const existing = contact({ id: 4, name: "Ben Okafor", status: "customer", phone: "555-0101" });
  const { calls, user, onOpenChange } = setup(existing);
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("Status")).toHaveValue("customer");
  expect(screen.getByLabelText("Phone")).toHaveValue("555-0101");

  await user.clear(screen.getByLabelText("Phone"));
  await user.click(screen.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(saves(calls)).toEqual([{ method: "PATCH", path: "/api/contacts/4", body: { phone: null } }]);
});

test("when the backend refuses a field, its message shows next to the field and the dialog stays open (R-REC-1)", async () => {
  const refusal = () =>
    Response.json(
      { detail: "Check the highlighted fields.", fields: { email: "That email is already used by Ben Okafor" } },
      { status: 422 },
    );
  const { user, onOpenChange } = setup(undefined, refusal);
  await user.type(screen.getByLabelText("Name"), "Ana Ruiz");
  await user.type(screen.getByLabelText("Email"), "ben@acme.example.com");
  await user.click(screen.getByRole("button", { name: "Save contact" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(screen.getByText("That email is already used by Ben Okafor")).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  expect(onOpenChange).not.toHaveBeenCalled();
});
