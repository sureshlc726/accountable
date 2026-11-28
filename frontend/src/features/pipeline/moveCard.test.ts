import { deal } from "../../test/fixtures";
import { TEST_META } from "../../test/render";
import { type Board, boardFrom, boardTotals, columnTotals, moveCard } from "./moveCard";

const { today, stages } = TEST_META;
const names = (board: Board, stage: keyof Board) => board[stage].map((d) => d.name);
const positions = (board: Board, stage: keyof Board) => board[stage].map((d) => d.position);

function sample(): Board {
  return boardFrom(
    [
      deal({ id: 1, name: "A", stage: "new", position: 0, value_cents: 100_000 }),
      deal({ id: 2, name: "B", stage: "new", position: 1, value_cents: 200_000 }),
      deal({
        id: 3,
        name: "C",
        stage: "new",
        position: 2,
        value_cents: 300_000,
        close_date: "2026-11-01",
        is_late: true,
      }),
      deal({ id: 4, name: "P", stage: "proposal", position: 0, probability: 60, value_cents: 1_000_000 }),
      deal({
        id: 5,
        name: "W",
        stage: "won",
        position: 0,
        probability: 100,
        value_cents: 5_000_000,
        close_date: "2026-10-01",
      }),
    ],
    stages,
  );
}

test("groups cards by stage in board order", () => {
  const board = sample();
  expect(names(board, "new")).toEqual(["A", "B", "C"]);
  expect(names(board, "negotiation")).toEqual([]);
});

test("reorders within a column without changing the deal", () => {
  const board = moveCard(sample(), 1, "new", 2, today, stages);
  expect(names(board, "new")).toEqual(["B", "C", "A"]);
  expect(positions(board, "new")).toEqual([0, 1, 2]);
  expect(board.new[2]!.probability).toBe(10);
});

test("moves across columns, taking the new stage's probability", () => {
  const board = moveCard(sample(), 2, "proposal", 1, today, stages);
  expect(names(board, "new")).toEqual(["A", "C"]);
  expect(positions(board, "new")).toEqual([0, 1]);
  expect(names(board, "proposal")).toEqual(["P", "B"]);
  expect(board.proposal[1]).toMatchObject({ stage: "proposal", probability: 50, position: 1 });
});

test("a move to Won sets today's close date and clears late", () => {
  const board = moveCard(sample(), 3, "won", 0, today, stages);
  expect(board.won[0]).toMatchObject({ name: "C", probability: 100, close_date: "2026-11-27", is_late: false });
});

test("an index past the end is clamped", () => {
  expect(names(moveCard(sample(), 1, "proposal", 99, today, stages), "proposal")).toEqual(["P", "A"]);
});

test("column totals and expected revenue use each deal's own probability", () => {
  expect(columnTotals(sample().proposal)).toEqual({ count: 1, valueCents: 1_000_000, expectedCents: 600_000 });
  expect(columnTotals(sample().new)).toEqual({ count: 3, valueCents: 600_000, expectedCents: 60_000 });
});

test("board totals cover open deals only, and update after a move", () => {
  const before = boardTotals(sample(), stages);
  expect(before).toEqual({ openValueCents: 1_600_000, expectedCents: 660_000, openCount: 4, lateCount: 1 });
  const after = boardTotals(moveCard(sample(), 3, "won", 0, today, stages), stages);
  expect(after).toEqual({ openValueCents: 1_300_000, expectedCents: 630_000, openCount: 3, lateCount: 0 });
});
