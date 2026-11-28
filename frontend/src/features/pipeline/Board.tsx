import {
  type Announcements,
  closestCorners,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMeta } from "../../api/meta";
import { invalidateData, moveDeal } from "../../api/queries";
import type { Deal, Stage, StageMeta } from "../../api/types";
import { formatMoneyShort } from "../../lib/money";
import { toastError } from "../../lib/forms";
import { STAGE_STYLES } from "../../lib/stageStyles";
import { DealCard } from "./DealCard";
import { type Board as BoardState, boardFrom, columnTotals, moveCard, stageOf } from "./moveCard";
import styles from "./Pipeline.module.css";

const columnId = (stage: Stage) => `column:${stage}`;
const stageFromColumnId = (id: string | number) =>
  String(id).startsWith("column:") ? (String(id).slice(7) as Stage) : undefined;

function SortableCard({ deal }: { deal: Deal }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id });
  return (
    <DealCard
      deal={deal}
      innerRef={setNodeRef}
      className={isDragging ? styles.placeholder : ""}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      dragProps={{ ...attributes, ...listeners, "aria-roledescription": "Deal card" } as never}
    />
  );
}

function Column({ stage, deals, onAdd }: { stage: StageMeta; deals: Deal[]; onAdd: (stage: Stage) => void }) {
  const { setNodeRef } = useDroppable({ id: columnId(stage.key) });
  const look = STAGE_STYLES[stage.key];
  const totals = columnTotals(deals);
  return (
    <section className={styles.column} aria-label={`${stage.label} column`} data-stage={stage.key}>
      <header
        className={`${styles.header} ${stage.key === "negotiation" ? styles.inverse : ""}`}
        style={{ background: look.header, color: look.headerText }}
      >
        <div className={styles.headerTop}>
          <span>{stage.label}</span>
          <span className={`mono ${styles.count}`} data-testid="column-count">
            {totals.count}
          </span>
        </div>
        <div className={`mono ${styles.total}`} data-testid="column-total">
          {formatMoneyShort(totals.valueCents)}
        </div>
        <div className={styles.expected} style={{ color: look.headerMuted }} data-testid="column-expected">
          {stage.is_open ? (
            <>
              {stage.probability}% · expected{" "}
              <span className="mono" style={{ color: look.headerText }}>
                {formatMoneyShort(totals.expectedCents)}
              </span>
            </>
          ) : (
            `Closed, ${stage.probability}%`
          )}
        </div>
      </header>
      <button
        type="button"
        className={styles.add}
        onClick={() => onAdd(stage.key)}
        aria-label={`Add deal to ${stage.label}`}
      >
        <Plus size={15} aria-hidden="true" /> Add deal
      </button>
      <SortableContext id={columnId(stage.key)} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={styles.cards}>
          {deals.map((deal) => (
            <SortableCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}

/** The pipeline board (R-PIPE-1 to 8). Cards move at once on drop, the totals with
 * them; the move is then saved, and undone with a message if saving fails. */
export function Board({
  deals,
  onAdd,
  onChange,
}: {
  deals: Deal[];
  onAdd: (stage: Stage) => void;
  onChange: (board: BoardState) => void;
}) {
  const meta = useMeta();
  const client = useQueryClient();
  const [board, setBoard] = useState<BoardState>(() => boardFrom(deals, meta.stages));
  const [activeId, setActiveId] = useState<number | null>(null);
  const before = useRef<BoardState | null>(null);
  const saving = useRef(0);

  // Take the server's board when the server's deals change (after a save, or any other
  // edit), unless a card is in the air or still being saved. Only new data triggers this,
  // so ending a drag never puts back an older order.
  useEffect(() => {
    if (before.current === null && saving.current === 0) setBoard(boardFrom(deals, meta.stages));
  }, [deals, meta.stages]);
  useEffect(() => onChange(board), [board, onChange]);

  // The keyboard handler reads the latest board when a key is pressed, after this has run.
  const boardRef = useRef(board);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);
  // Keyboard moves: up and down within a column, left and right to the next column (R-PIPE-7).
  const coordinateGetter = useMemo<KeyboardCoordinateGetter>(
    () => (event, args) => {
      if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") return sortableKeyboardCoordinates(event, args);
      const { active, droppableRects } = args.context;
      const current = active ? stageOf(boardRef.current, Number(active.id)) : undefined;
      const order = meta.stages.map((s) => s.key);
      const target = current ? order[order.indexOf(current) + (event.code === "ArrowRight" ? 1 : -1)] : undefined;
      const rect = target ? droppableRects.get(columnId(target)) : undefined;
      if (!rect) return undefined;
      event.preventDefault();
      // dnd-kit places the card's top-left corner at these coordinates.
      return { x: rect.left, y: rect.top };
    },
    [meta.stages],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );
  const label = (stage: Stage | undefined) => meta.stages.find((s) => s.key === stage)?.label ?? "";
  const nameOf = (id: string | number) =>
    Object.values(board)
      .flat()
      .find((d) => d.id === Number(id))?.name ?? "the deal";

  const placeOf = (overId: string | number | undefined, current: BoardState) => {
    if (overId === undefined) return undefined;
    const column = stageFromColumnId(overId);
    if (column) return { stage: column, index: current[column].length };
    const stage = stageOf(current, Number(overId));
    if (!stage) return undefined;
    return { stage, index: current[stage].findIndex((d) => d.id === Number(overId)) };
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${label(placeOf(over.id, board)?.stage)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped in ${label(placeOf(over.id, board)?.stage)}.`
        : `${nameOf(active.id)} put back.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    before.current = board;
    setActiveId(Number(active.id));
  };

  // While dragging across columns, the card joins the column under it, so the totals move with it.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    setBoard((current) => {
      const from = stageOf(current, Number(active.id));
      const to = placeOf(over.id, current);
      if (!from || !to || from === to.stage) return current;
      return moveCard(current, Number(active.id), to.stage, to.index, meta.today, meta.stages);
    });
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    const start = before.current;
    before.current = null;
    if (!start) return;
    if (!over) {
      setBoard(start);
      return;
    }
    const id = Number(active.id);
    const to = placeOf(over.id, board);
    if (!stageOf(board, id) || !to) return;
    // The card lands where it was dropped: on a card, it takes that card's place; on a
    // column's empty space, it goes to the bottom (R-PIPE-3).
    const stage = to.stage;
    const next = moveCard(board, id, stage, to.index, meta.today, meta.stages);
    setBoard(next);

    const fromStage = stageOf(start, id);
    const fromIndex = fromStage ? start[fromStage].findIndex((d) => d.id === id) : -1;
    const finalIndex = next[stage].findIndex((d) => d.id === id);
    if (fromStage === stage && fromIndex === finalIndex) return;

    saving.current += 1;
    try {
      await moveDeal(id, { stage, index: finalIndex });
      saving.current -= 1;
      await invalidateData(client);
    } catch (error) {
      saving.current -= 1;
      setBoard(start);
      toastError(error, "Couldn't move the deal.");
    }
  };

  const active = useMemo(
    () =>
      activeId === null
        ? null
        : (Object.values(board)
            .flat()
            .find((d) => d.id === activeId) ?? null),
    [activeId, board],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        if (before.current) setBoard(before.current);
        before.current = null;
        setActiveId(null);
      }}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "To move a deal, press space or enter to pick it up, use the arrow keys to move it, and press space or enter again to drop it. Press escape to cancel.",
        },
      }}
    >
      <div className={styles.board} role="region" aria-label="Pipeline board">
        {meta.stages.map((stage) => (
          <Column key={stage.key} stage={stage} deals={board[stage.key] ?? []} onAdd={onAdd} />
        ))}
      </div>
      <DragOverlay>{active ? <DealCard deal={active} className={styles.overlay} /> : null}</DragOverlay>
    </DndContext>
  );
}
