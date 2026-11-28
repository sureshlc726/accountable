import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { deal } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { PipelinePage } from "./PipelinePage";

const deals = [
  deal({ id: 1, name: "Alpha", stage: "new", value_cents: 100_000, probability: 10 }),
  deal({ id: 2, name: "Bravo", stage: "proposal", value_cents: 200_000, probability: 50, is_late: true }),
  deal({ id: 3, name: "Charlie", stage: "won", value_cents: 500_000, probability: 100 }),
];

function renderPipeline(routes: Record<string, (call: ApiCall) => unknown> = {}) {
  const calls = mockApi({
    "GET /api/deals": () => deals,
    "GET /api/organizations": () => [],
    "GET /api/contacts": () => [],
    ...routes,
  });
  renderWithApp(<PipelinePage />, { path: "/pipeline", at: "/pipeline" });
  return { calls, user: userEvent.setup() };
}

const openDealsFigure = (testId: string) => within(screen.getByLabelText("Open deals")).getByTestId(testId);

test("the board has six columns, in pipeline order (R-PIPE-1)", async () => {
  renderPipeline();
  await screen.findByRole("region", { name: "Pipeline board" });
  const columns = within(screen.getByRole("region", { name: "Pipeline board" })).getAllByRole("region");
  expect(columns.map((column) => column.getAttribute("aria-label"))).toEqual([
    "New column",
    "Qualified column",
    "Proposal column",
    "Negotiation column",
    "Won column",
    "Lost column",
  ]);
});

test("above the board, four figures cover open deals only (R-PIPE-2)", async () => {
  renderPipeline();
  await screen.findByLabelText("Open deals");
  expect(openDealsFigure("open-value")).toHaveTextContent("US$3K");
  expect(openDealsFigure("open-expected")).toHaveTextContent("US$1.1K");
  expect(openDealsFigure("open-count")).toHaveTextContent("2");
  expect(openDealsFigure("late-count")).toHaveTextContent("1");
});

test("a column's Add deal opens the deal form with that stage set (R-PIPE-5)", async () => {
  const { calls, user } = renderPipeline({ "POST /api/deals": () => deal({ id: 9, stage: "qualified" }) });
  await user.click(await screen.findByRole("button", { name: "Add deal to Qualified" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(dialog).getByLabelText("Stage")).toHaveValue("qualified");
  expect(within(dialog).getByLabelText("Probability of close (%)")).toHaveValue("25");
  await user.type(within(dialog).getByLabelText("Name"), "Delta");
  await user.type(within(dialog).getByLabelText("Value (US$)"), "750");
  await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.find((call) => call.method === "POST")!.body).toMatchObject({ name: "Delta", stage: "qualified" });
});

test("Cancel closes the deal form without saving", async () => {
  const { calls, user } = renderPipeline();
  await user.click(await screen.findByRole("button", { name: "Add deal to Won" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(dialog).getByLabelText("Close date")).toHaveValue("2026-11-27");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
});

test("shows a loading panel, then a plain message if the deals can't be loaded", async () => {
  renderPipeline({ "GET /api/deals": () => Response.json({ detail: "boom" }, { status: 500 }) });
  expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load deals. Try again.");
  expect(screen.queryByLabelText("Open deals")).not.toBeInTheDocument();
});
