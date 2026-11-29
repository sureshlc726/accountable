// Small pieces used everywhere: money, dates, stage and status pills.
import type { ContactStatus, Stage } from "../api/types";
import { useStage } from "../api/meta";
import { formatDay, formatDayShort, localDate } from "../lib/dates";
import { formatMoney, formatMoneyShort } from "../lib/money";
import { STAGE_STYLES, STATUS_STYLES } from "../lib/stageStyles";

export function Money({ cents, short = false }: { cents: number; short?: boolean }) {
  return <span className="mono">{short ? formatMoneyShort(cents) : formatMoney(cents)}</span>;
}

export function DateText({
  value,
  short = false,
  late = false,
}: {
  value: string | null | undefined;
  short?: boolean;
  late?: boolean;
}) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="mono" style={late ? { color: "var(--alert-text)", fontWeight: 600 } : undefined}>
      {short ? formatDayShort(value) : formatDay(value)}
    </span>
  );
}

export function StageDot({ stage, size = 9 }: { stage: Stage; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: 3,
        background: STAGE_STYLES[stage].color,
        flex: "none",
      }}
    />
  );
}

export function StagePill({ stage }: { stage: Stage }) {
  const { label } = useStage(stage);
  return (
    <span className="pill" style={{ background: "var(--page)", fontWeight: 500 }}>
      <StageDot stage={stage} size={8} />
      {label}
    </span>
  );
}

export function StatusPill({ status }: { status: ContactStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span className="pill" style={{ background: style.background, color: style.color }}>
      {style.label}
    </span>
  );
}

export function LatePill({ label = "Late" }: { label?: string }) {
  return <span className="pill pill-late">{label}</span>;
}

export function Skeleton({
  height = 16,
  width = "100%",
  radius = 6,
}: {
  height?: number;
  width?: number | string;
  radius?: number;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ display: "block", height, width, borderRadius: radius, background: "var(--skeleton)" }}
    />
  );
}

export function LoadingPanel({ rows = 6 }: { rows?: number }) {
  return (
    <div className="panel" aria-busy="true" aria-label="Loading" style={{ display: "grid", gap: 14 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={18} width={`${90 - (i % 3) * 15}%`} />
      ))}
    </div>
  );
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Shown when a page's data couldn't be loaded. */
export function ErrorPanel({ error }: { error: Error }) {
  return (
    <div className="panel" role="alert">
      <h2>Couldn't load this page</h2>
      <p className="muted" style={{ marginTop: 6 }}>
        {error.message}
      </p>
    </div>
  );
}

type WhoDidWhat = {
  created_at: string;
  created_by_name?: string | null;
  updated_at: string;
  updated_by_name?: string | null;
};

function byOn(verb: string, name: string | null | undefined, timestamp: string): string {
  const day = formatDay(localDate(timestamp));
  return name ? `${verb} by ${name} on ${day}` : `${verb} on ${day}`;
}

/** "Added by Ana Ruiz on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026" (R-AUTH-9).
 * Only the first part when nobody has changed it since; no name when none was recorded. */
export function AddedBy({ record }: { record: WhoDidWhat }) {
  const changed = record.updated_at !== record.created_at;
  return (
    <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>
      {byOn("Added", record.created_by_name, record.created_at)}
      {changed && ` · ${byOn("Last changed", record.updated_by_name, record.updated_at)}`}
    </p>
  );
}
