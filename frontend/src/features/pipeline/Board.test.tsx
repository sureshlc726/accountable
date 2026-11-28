import { act, screen, waitFor, within } from "@testing-library/react";
import { Toaster } from "sonner";
import { deal } from "../../test/fixtures";
import { mockApi, renderWithApp } from "../../test/render";
import { Board } from "./Board";

// Drag gestures don't work in jsdom, so capture the board's drag handlers and call them.
const handlers: { onDragStart?: (e: unknown) => void; onDragEnd?: (e: unknown) => Promise<void> } = {};
vi.mock("@dnd-kit/core", async (original) => {
  const actual = await original<typeof import("@dnd-kit/core")>();
  return {
    ...actual,
    DndContext: (props: {
      children: React.ReactNode;
      onDragStart: (e: unknown) => void;
      onDragEnd: (e: unknown) => Promise<void>;
    }) => {
      handlers.onDragStart = props.onDragStart;
      handlers.onDragEnd = props.onDragEnd;
      return <>{props.children}</>;
    },
  };
});

const deals = [
  deal({ id: 1, name: "Alpha", stage: "new", position: 0, value_cents: 100_000 }),
  deal({ id: 2, name: "Bravo", stage: "new", position: 1, value_cents: 200_000 }),
];
const column = (name: string) => screen.getByRole("region", { name: `${name} column` });
const cardNames = (name: string) => [...column(name).querySelectorAll("[data-deal-id] a")].map((a) => a.textContent);

async function drop(id: number, overId: string | number) {
  await act(async () => {
    handlers.onDragStart!({ active: { id } });
  });
  await act(async () => {
    await handlers.onDragEnd!({ active: { id }, over: { id: overId } });
  });
}

test("a drop moves the card at once and saves the move", async () => {
  const calls = mockApi({ "POST /api/deals/:id/move": () => [], "GET /api/deals": () => deals });
  renderWithApp(<Board deals={deals} onAdd={vi.fn()} onChange={vi.fn()} />);
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  await drop(1, 2); // Alpha dropped on Bravo: below it
  expect(cardNames("New")).toEqual(["Bravo", "Alpha"]);
  await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeTruthy());
  expect(calls.find((c) => c.method === "POST")).toEqual({
    method: "POST",
    path: "/api/deals/1/move",
    body: { stage: "new", index: 1 },
  });
});

test("dropped on another column, the card joins it and the column totals change", async () => {
  mockApi({ "POST /api/deals/:id/move": () => [], "GET /api/deals": () => deals });
  renderWithApp(<Board deals={deals} onAdd={vi.fn()} onChange={vi.fn()} />);
  await drop(2, "column:won");
  expect(cardNames("Won")).toEqual(["Bravo"]);
  expect(within(column("Won")).getByTestId("column-count")).toHaveTextContent("1");
  expect(within(column("New")).getByTestId("column-total")).toHaveTextContent("US$1K");
});

test("when saving fails, the card goes back and a message explains why (R-PIPE-4)", async () => {
  mockApi({
    "POST /api/deals/:id/move": () => Response.json({ detail: "boom" }, { status: 500 }),
    "GET /api/deals": () => deals,
  });
  renderWithApp(
    <>
      <Board deals={deals} onAdd={vi.fn()} onChange={vi.fn()} />
      <Toaster />
    </>,
  );
  await drop(1, "column:proposal");
  await waitFor(() => expect(cardNames("New")).toEqual(["Alpha", "Bravo"]));
  expect(cardNames("Proposal")).toEqual([]);
  expect(await screen.findByText("Couldn't move the deal. Try again.")).toBeInTheDocument();
});
