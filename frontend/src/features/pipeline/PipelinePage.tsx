import { useCallback, useState } from "react";
import { useMeta } from "../../api/meta";
import { useDeals } from "../../api/queries";
import type { Stage } from "../../api/types";
import { ErrorPanel, LoadingPanel } from "../../components/Display";
import { PageHeader } from "../../components/PageHeader";
import { formatMoneyShort } from "../../lib/money";
import { DealForm } from "../deals/DealForm";
import { Board } from "./Board";
import { type Board as BoardState, boardTotals } from "./moveCard";
import styles from "./Pipeline.module.css";

export function PipelinePage() {
  const meta = useMeta();
  const { data, error, isLoading } = useDeals();
  const [adding, setAdding] = useState<Stage | null>(null);
  const [board, setBoard] = useState<BoardState | null>(null);
  const onChange = useCallback((next: BoardState) => setBoard(next), []);
  const totals = board ? boardTotals(board, meta.stages) : null;

  return (
    <>
      <div className={styles.head}>
        <PageHeader title="Pipeline" subtitle="Drag a deal to change its stage. Drop it on Won or Lost to close it." />
        {totals && (
          <div className={styles.sum} aria-label="Open deals">
            <div className={styles.chip}>
              <span className={styles.label}>Open value</span>
              <span className={`mono ${styles.figure}`} data-testid="open-value">
                {formatMoneyShort(totals.openValueCents)}
              </span>
            </div>
            <div className={styles.chip}>
              <span className={styles.label}>Expected revenue</span>
              <span className={`mono ${styles.figure}`} data-testid="open-expected">
                {formatMoneyShort(totals.expectedCents)}
              </span>
            </div>
            <div className={styles.chip}>
              <span className={styles.label}>Open deals</span>
              <span className={`mono ${styles.figure}`} data-testid="open-count">
                {totals.openCount}
              </span>
            </div>
            <div className={`${styles.chip} ${styles.lateChip}`}>
              <span className={styles.label}>Late</span>
              <span className={`mono ${styles.figure}`} data-testid="late-count">
                {totals.lateCount}
              </span>
            </div>
          </div>
        )}
      </div>
      {error ? (
        <ErrorPanel error={error} />
      ) : isLoading || !data ? (
        <LoadingPanel rows={8} />
      ) : (
        <Board deals={data} onAdd={setAdding} onChange={onChange} />
      )}
      {adding && (
        <DealForm open onOpenChange={() => setAdding(null)} defaults={{ stage: adding }} onSaved={() => undefined} />
      )}
    </>
  );
}
