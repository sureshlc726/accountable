import type { Announcements } from "@dnd-kit/core";
import { act, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { deal } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { Board } from "./Board";

// dnd-kit always finds something under a card in jsdom, so drops onto nothing, or onto
// something that has left the board, can only be reached by calling its handlers.
type DragEvent = { active: { id: number }; over: { id: string | number } | null };
const dnd: {
  onDragStart?: (event: Pick<DragEvent, "active">) => void;
  onDragOver?: (event: DragEvent) => void;
  onDragEnd?: (event: DragEvent) => Promise<void>;
  announcements?: Announcements;
} = {};

vi.mock("@dnd-kit/core", async (original) => {
  const actual = await original<typeof import("@dnd-kit/core")>();
  return {
    ...actual,
    DndContext: (props: {
      children: ReactNode;
      onDragStart: typeof dnd.onDragStart;
      onDragOver: typeof dnd.onDragOver;
      onDragEnd: typeof dnd.onDragEnd;
      accessibility: { announcements: Announcements };
    }) => {
      dnd.onDragStart = props.onDragStart;
      dnd.onDragOver = props.onDragOver;
      dnd.onDragEnd = props.onDragEnd;
      dnd.announcements = props.accessibility.announcements;
      return <>{props.children}</>;
    },
  };
});

const deals = [
  deal({ id: 1, name: "Alpha", stage: "new", position: 0 }),
  deal({ id: 2, name: "Bravo", stage: "new", position: 1 }),
];
const cardNames = (name: string) =>
  [...screen.getByRole("region", { name: `${name} column` }).querySelectorAll("[data-deal-id] a")].map(
    (a) => a.textContent,
  );

function renderBoard(): ApiCall[] {
  const calls = mockApi({ "POST /api/deals/:id/move": () => [], "GET /api/deals": () => deals });
  renderWithApp(<Board deals={deals} onAdd={vi.fn()} onChange={vi.fn()} />);
  return calls;
}

async function drag(id: number, path: DragEvent["over"][], dropOn: DragEvent["over"]) {
  await act(async () => dnd.onDragStart!({ active: { id } }));
  for (const over of path) await act(async () => dnd.onDragOver!({ active: { id }, over }));
  await act(async () => dnd.onDragEnd!({ active: { id }, over: dropOn }));
}

test("a card let go over nothing goes back where it was, unsaved (R-PIPE-3)", async () => {
  const calls = renderBoard();
  await drag(1, [{ id: "column:proposal" }, null], null);
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  expect(cardNames("Proposal")).toEqual([]);
  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
});

test("a card dropped on a card that has left the board stays put, unsaved", async () => {
  const calls = renderBoard();
  await drag(2, [{ id: 99 }], { id: 99 });
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
});

test("a drop with no card picked up changes nothing", async () => {
  const calls = renderBoard();
  await act(async () => dnd.onDragEnd!({ active: { id: 1 }, over: { id: "column:won" } }));
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
});

test("the screen reader hears when a card is put back, and names a missing deal plainly (R-PIPE-7)", () => {
  renderBoard();
  const { onDragOver, onDragEnd } = dnd.announcements!;
  const active = { id: 1 } as Parameters<typeof onDragEnd>[0]["active"];
  expect(onDragEnd({ active, over: null })).toBe("Alpha put back.");
  expect(onDragOver!({ active, over: null })).toBeUndefined();
  expect(onDragEnd({ active: { ...active, id: 99 }, over: null })).toBe("the deal put back.");
});
