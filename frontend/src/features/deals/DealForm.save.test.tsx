import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Deal } from "../../api/types";
import { contact, deal, organization } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { DealForm } from "./DealForm";

// The deal form opened from somewhere that leaves "what next" to the form (no onSaved),
// as the top bar's Add deal does.
function renderStandaloneForm(routes: Record<string, (call: ApiCall) => unknown>, existing?: Deal) {
  const calls = mockApi({
    "GET /api/organizations": () => [organization({ id: 3, name: "Halvorsen Freight" })],
    "GET /api/contacts": () => [contact({ id: 7, name: "Ana Ruiz", organization_name: "Halvorsen Freight" })],
    ...routes,
  });
  const onOpenChange = vi.fn();
  const app = renderWithApp(<DealForm open onOpenChange={onOpenChange} deal={existing} />);
  return { calls, onOpenChange, router: app.router, user: userEvent.setup() };
}

async function fillInNewDeal(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Name"), "Fleet telematics");
  await user.type(screen.getByLabelText("Value (US$)"), "1,240.50");
}

test("a new deal, once saved, opens its own page", async () => {
  const { onOpenChange, router, user } = renderStandaloneForm({ "POST /api/deals": () => deal({ id: 9 }) });
  await fillInNewDeal(user);
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/deals/9");
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

test("an edit, once saved, stays where it is", async () => {
  const existing = deal({ id: 5 });
  const { onOpenChange, router, user } = renderStandaloneForm({ "PATCH /api/deals/:id": () => existing }, existing);
  await user.type(screen.getByLabelText("Name"), " v2");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(router.state.location.pathname).toBe("/");
});

test("the organization and main contact picked are sent with the deal", async () => {
  const { calls, user } = renderStandaloneForm({ "POST /api/deals": () => deal({ id: 9 }) });
  await fillInNewDeal(user);
  await user.click(screen.getByLabelText("Organization"));
  await user.click(await screen.findByRole("option", { name: /Halvorsen Freight/ }));
  await user.click(screen.getByLabelText("Main contact"));
  await user.click(await screen.findByRole("option", { name: /Ana Ruiz/ }));
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(calls.find((call) => call.method === "POST")).toBeTruthy());
  expect(calls.find((call) => call.method === "POST")!.body).toMatchObject({
    value_cents: 124_050,
    organization_id: 3,
    contact_id: 7,
  });
});

test("a save the server refuses keeps the form open, with its reasons beside the fields", async () => {
  const { onOpenChange, user } = renderStandaloneForm({
    "POST /api/deals": () =>
      Response.json(
        { detail: "Check the highlighted fields.", fields: { name: "A deal with this name already exists" } },
        { status: 422 },
      ),
  });
  await fillInNewDeal(user);
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(screen.getByText("A deal with this name already exists")).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
  expect(onOpenChange).not.toHaveBeenCalled();
});
