// The board's pure logic: grouping cards into columns, moving a card, and the
// totals. The board updates with these at once; the save happens afterwards.
import type { Deal, Stage, StageMeta } from "../../api/types";
import { isLate } from "../../lib/late";

export type Board = Record<Stage, Deal[]>;

export function emptyBoard(stages: StageMeta[]): Board {
  return Object.fromEntries(stages.map((s) => [s.key, []])) as unknown as Board;
}

/** Cards grouped by stage, each column in board order (position 0 at the top). */
export function boardFrom(deals: Deal[], stages: StageMeta[]): Board {
  const board = emptyBoard(stages);
  for (const deal of deals) board[deal.stage]?.push(deal);
  for (const stage of Object.keys(board) as Stage[])
    board[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return board;
}

export function stageOf(board: Board, dealId: number): Stage | undefined {
  return (Object.keys(board) as Stage[]).find((stage) => board[stage].some((d) => d.id === dealId));
}

/** Moves a card to `index` in `toStage`'s column (clamped). A change of stage also
 * takes the new stage's probability, today's close date for Won or Lost, and
 * re-checks whether the deal is late, exactly as the backend will (R-PIPE-3). */
export function moveCard(
  board: Board,
  dealId: number,
  toStage: Stage,
  index: number,
  today: string,
  stages: StageMeta[],
): Board {
  const fromStage = stageOf(board, dealId);
  if (!fromStage) return board;
  const card = board[fromStage].find((d) => d.id === dealId)!;
  const next: Board = { ...board, [fromStage]: board[fromStage].filter((d) => d.id !== dealId) };
  let moved = card;
  if (fromStage !== toStage) {
    const meta = stages.find((s) => s.key === toStage)!;
    const closeDate = meta.is_open ? card.close_date : today;
    moved = {
      ...card,
      stage: toStage,
      probability: meta.probability,
      close_date: closeDate,
      is_late: isLate(toStage, closeDate, today, stages),
    };
  }
  const target = [...next[toStage]];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, moved);
  next[toStage] = target.map((d, position) => (d.position === position ? d : { ...d, position }));
  if (fromStage !== toStage)
    next[fromStage] = next[fromStage].map((d, position) => (d.position === position ? d : { ...d, position }));
  return next;
}

export function expectedCents(deals: Deal[]): number {
  return Math.round(deals.reduce((sum, d) => sum + (d.value_cents * d.probability) / 100, 0));
}

export function columnTotals(deals: Deal[]): { count: number; valueCents: number; expectedCents: number } {
  return {
    count: deals.length,
    valueCents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: expectedCents(deals),
  };
}

/** The figures above the board: open deals only (concern 10). */
export function boardTotals(
  board: Board,
  stages: StageMeta[],
): { openValueCents: number; expectedCents: number; openCount: number; lateCount: number } {
  const open = stages.filter((s) => s.is_open).flatMap((s) => board[s.key] ?? []);
  return {
    openValueCents: open.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: expectedCents(open),
    openCount: open.length,
    lateCount: open.filter((d) => d.is_late).length,
  };
}
