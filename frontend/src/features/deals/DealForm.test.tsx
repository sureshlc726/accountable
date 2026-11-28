import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { deal } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { DealForm } from "./DealForm";

function setup(existing?: ReturnType<typeof deal>) {
  const calls: ApiCall[] = mockApi({
    "GET /api/organizations": () => [],
    "GET /api/contacts": () => [],
    "POST /api/deals": () => deal({ id: 9 }),
    "PATCH /api/deals/:id": () => existing,
  });
  const onSaved = vi.fn();
  renderWithApp(<DealForm open onOpenChange={vi.fn()} deal={existing} onSaved={onSaved} />);
  return { calls, onSaved, user: userEvent.setup() };
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");

test("name and value are required, in plain words", async () => {
  const { calls, user } = setup();
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getByText("Enter a value")).toBeInTheDocument();
  expect(saves(calls)).toEqual([]);
});

test("picking a stage fills in its probability, and Won fills in today", async () => {
  const { user } = setup();
  const probability = screen.getByLabelText("Probability of close (%)");
  expect(probability).toHaveValue("10");
  await user.selectOptions(screen.getByLabelText("Stage"), "proposal");
  expect(probability).toHaveValue("50");
  expect(screen.getByLabelText("Close date")).toHaveValue("");
  await user.selectOptions(screen.getByLabelText("Stage"), "won");
  expect(probability).toHaveValue("100");
  expect(screen.getByLabelText("Close date")).toHaveValue("2026-11-27");
});

test("a new deal sends every field, with value in cents", async () => {
  const { calls, user, onSaved } = setup();
  await user.type(screen.getByLabelText("Name"), "Fleet telematics");
  await user.type(screen.getByLabelText("Value (US$)"), "124000");
  await user.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saves(calls)).toEqual([
    {
      method: "POST",
      path: "/api/deals",
      body: {
        name: "Fleet telematics",
        stage: "negotiation",
        value_cents: 12_400_000,
        probability: 75,
        close_date: null,
        organization_id: null,
        contact_id: null,
      },
    },
  ]);
});

test("an edit sends only what changed, so a hand-set probability is kept", async () => {
  const existing = deal({ id: 5, stage: "proposal", probability: 65 });
  const { calls, user, onSaved } = setup(existing);
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("65");
  await user.clear(screen.getByLabelText("Name"));
  await user.type(screen.getByLabelText("Name"), "POS rollout, phase 2");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saves(calls)).toEqual([{ method: "PATCH", path: "/api/deals/5", body: { name: "POS rollout, phase 2" } }]);
});

test("a hand-set probability survives until the stage changes", async () => {
  const existing = deal({ id: 5, stage: "proposal", probability: 65 });
  const { calls, user, onSaved } = setup(existing);
  await user.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("75");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saves(calls)[0]!.body).toEqual({ stage: "negotiation", probability: 75 });
});
