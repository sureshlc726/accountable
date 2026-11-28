import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";

const known = [
  organization({ id: 1, name: "Northwind Ltd", industry: "Retail" }),
  organization({ id: 2, name: "Acme Corp", industry: "Logistics" }),
  organization({ id: 3, name: "Bluebird Shops", industry: "Retail" }),
  organization({ id: 4, name: "Quiet Co", industry: null }),
];

function setup(existing?: ReturnType<typeof organization>, saveResponse?: () => unknown) {
  const calls: ApiCall[] = mockApi({
    "GET /api/organizations": () => known,
    "POST /api/organizations": saveResponse ?? (() => organization({ id: 9, name: "Fabrikam" })),
    "PATCH /api/organizations/:id": saveResponse ?? (() => existing),
  });
  const onOpenChange = vi.fn();
  const onSaved = vi.fn();
  renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} organization={existing} onSaved={onSaved} />);
  return { calls, onOpenChange, onSaved, user: userEvent.setup() };
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");

test("name is required, in plain words (R-REC-1)", async () => {
  const { calls, user } = setup();
  await user.click(screen.getByRole("button", { name: "Save organization" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
  expect(saves(calls)).toEqual([]);
});

test("a new organization sends trimmed fields, with blanks as empty, then reports the saved record", async () => {
  const { calls, user, onOpenChange, onSaved } = setup();
  expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  await user.type(screen.getByLabelText("Name"), "  Fabrikam  ");
  await user.type(screen.getByLabelText("Website"), "www.fabrikam.example.com");
  await user.type(screen.getByLabelText("Notes"), "   ");
  await user.click(screen.getByRole("button", { name: "Save organization" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: "Fabrikam" })));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(saves(calls)).toEqual([
    {
      method: "POST",
      path: "/api/organizations",
      body: { name: "Fabrikam", website: "www.fabrikam.example.com", industry: null, notes: null },
    },
  ]);
});

test("the industry field suggests the industries already in use, once each, in order", async () => {
  setup();
  await waitFor(() =>
    expect(screen.getAllByRole("option", { hidden: true }).map((o) => o.getAttribute("value"))).toEqual([
      "Logistics",
      "Retail",
    ]),
  );
});

test("an edit starts from the organization and sends only what changed", async () => {
  const existing = organization({ id: 5, name: "Northwind Ltd", industry: "Retail", notes: "Key account" });
  const { calls, user, onSaved } = setup(existing);
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Industry")).toHaveValue("Retail");
  expect(screen.getByLabelText("Notes")).toHaveValue("Key account");

  await user.clear(screen.getByLabelText("Industry"));
  await user.type(screen.getByLabelText("Industry"), "Wholesale");
  await user.click(screen.getByRole("button", { name: "Save organization" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saves(calls)).toEqual([{ method: "PATCH", path: "/api/organizations/5", body: { industry: "Wholesale" } }]);
});

test("when the backend refuses a field, its message shows next to the field and the dialog stays open (R-REC-1)", async () => {
  const refusal = () =>
    Response.json(
      { detail: "Check the highlighted fields.", fields: { name: "An organization with this name already exists" } },
      { status: 422 },
    );
  const { user, onOpenChange, onSaved } = setup(undefined, refusal);
  await user.type(screen.getByLabelText("Name"), "Northwind Ltd");
  await user.click(screen.getByRole("button", { name: "Save organization" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(screen.getByText("An organization with this name already exists")).toBeInTheDocument();
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});
