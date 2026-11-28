import { Area, AreaChart, Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { useMeta } from "../../api/meta";
import type { FunnelStep, MonthPoint } from "../../api/types";
import { formatMonth } from "../../lib/dates";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import { STAGE_STYLES } from "../../lib/stageStyles";
import styles from "./Dashboard.module.css";
import { useWidth } from "./useWidth";

const GRID = "var(--line)";
const SEA = "var(--primary)";
const SEA_TEXT = "var(--primary-text)";
const SLATE = "var(--neutral)";
const CURSOR = "var(--chart-cursor)";
const axisProps = { tick: { className: styles.axis }, tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  borderRadius: 10,
  border: 0,
  background: "var(--panel)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-tooltip)",
  fontFamily: "var(--font-sans)",
};

/** R-DASH-2: revenue won per month, last 12 months. */
export function RevenueChart({ months }: { months: MonthPoint[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const data = months.map((m) => ({ month: formatMonth(m.month), revenue: m.revenue_won_cents }));
  const total = months.reduce((sum, m) => sum + m.revenue_won_cents, 0);
  const best = months.reduce((top, m) => (m.revenue_won_cents > top.revenue_won_cents ? m : top), months[0]!);
  return (
    <figure ref={ref} style={{ margin: 0 }} aria-label="Revenue won by month">
      <figcaption className="visually-hidden">
        Revenue won over the last 12 months: {formatMoney(total)} in all. The best month was {formatMonth(best.month)}{" "}
        with {formatMoney(best.revenue_won_cents)}.{" "}
        {months.map((m) => `${formatMonth(m.month)}: ${formatMoney(m.revenue_won_cents)}`).join("; ")}.
      </figcaption>
      {width > 0 && (
        <AreaChart width={width} height={290} data={data} margin={{ top: 10, right: 30, bottom: 0, left: 8 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SEA} stopOpacity={0.18} />
              <stop offset="100%" stopColor={SEA} stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" {...axisProps} interval={0} />
          <YAxis {...axisProps} width={72} tickFormatter={(v: number) => (v ? formatMoneyShort(v) : "0")} />
          <Tooltip
            formatter={(v) => [formatMoney(Number(v)), "Revenue won"]}
            contentStyle={tooltipStyle}
            cursor={{ stroke: CURSOR }}
          />
          <Area
            type="linear"
            dataKey="revenue"
            stroke={SEA}
            strokeWidth={2.5}
            fill="url(#revenueFill)"
            // A dot marks the current month, the line's last point.
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === data.length - 1 ? (
                <circle
                  key="latest"
                  cx={props.cx}
                  cy={props.cy}
                  r={4.5}
                  fill={SEA_TEXT}
                  stroke="var(--panel)"
                  strokeWidth={2}
                />
              ) : (
                <g key={`dot-${props.index}`} />
              )
            }
            activeDot={{ r: 5, fill: SEA_TEXT, stroke: "var(--panel)" }}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </figure>
  );
}

/** R-DASH-3: deals won and lost per month, side by side. */
export function WonLostChart({ months }: { months: MonthPoint[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const data = months.map((m) => ({ month: formatMonth(m.month).slice(0, 3), won: m.won_count, lost: m.lost_count }));
  const won = months.reduce((s, m) => s + m.won_count, 0);
  const lost = months.reduce((s, m) => s + m.lost_count, 0);
  return (
    <figure ref={ref} style={{ margin: 0 }} aria-label="Deals won and lost by month">
      <figcaption className="visually-hidden">
        Over the last 12 months, {won} deals were won and {lost} were lost.{" "}
        {months.map((m) => `${formatMonth(m.month)}: ${m.won_count} won, ${m.lost_count} lost`).join("; ")}.
      </figcaption>
      <div className={styles.legend} aria-hidden="true">
        <span>
          <i style={{ background: SEA }} />
          Won
        </span>
        <span>
          <i style={{ background: SLATE }} />
          Lost
        </span>
      </div>
      {width > 0 && (
        <BarChart width={width} height={250} data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" {...axisProps} interval={0} />
          <YAxis {...axisProps} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--faint)", stroke: CURSOR }} />
          <Bar dataKey="won" name="Won" fill={SEA} radius={[3, 3, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          <Bar
            dataKey="lost"
            name="Lost"
            fill={SLATE}
            radius={[3, 3, 0, 0]}
            maxBarSize={14}
            isAnimationActive={false}
          />
        </BarChart>
      )}
    </figure>
  );
}

/** R-DASH-4: a stepped funnel. Each band is in its stage's color, narrower as less value
 * reaches it; the value and its share of New are on the right. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const meta = useMeta();
  const { ref, width } = useWidth<HTMLDivElement>();
  const rowH = 46;
  const gap = 6;
  const labelW = Math.min(140, width * 0.24);
  const inner = Math.max(0, width - labelW * 2);
  const label = (stage: string) => meta.stages.find((s) => s.key === stage)?.label ?? stage;
  return (
    <figure ref={ref} style={{ margin: 0 }} aria-label="Sales funnel">
      <figcaption className="visually-hidden">
        Value reaching each stage:{" "}
        {steps
          .map((s) => `${label(s.stage)} ${formatMoney(s.value_cents)}, ${Math.round(s.share * 100)}% of New`)
          .join("; ")}
        .
      </figcaption>
      {width > 0 && (
        <svg width={width} height={(rowH + gap) * steps.length} role="presentation">
          {steps.map((step, i) => {
            const w = inner * step.share;
            const x = labelW + (inner - w) / 2;
            const y = i * (rowH + gap);
            const nextShare = i < steps.length - 1 ? steps[i + 1]!.share : step.share * 0.9;
            const nw = inner * nextShare;
            const nx = labelW + (inner - nw) / 2;
            return (
              <g key={step.stage}>
                <path
                  d={`M${x},${y} L${x + w},${y} L${nx + nw},${y + rowH} L${nx},${y + rowH} Z`}
                  fill={STAGE_STYLES[step.stage].color}
                />
                <text x={0} y={y + rowH / 2 + 5} fontWeight={600} fontSize={14} fill="var(--ink)">
                  {label(step.stage)}
                </text>
                <text
                  x={width}
                  y={y + rowH / 2 - 2}
                  textAnchor="end"
                  fontSize={13}
                  fontWeight={600}
                  fill="var(--ink)"
                  className="mono"
                >
                  {formatMoneyShort(step.value_cents)}
                </text>
                <text x={width} y={y + rowH / 2 + 14} textAnchor="end" className={styles.axis}>
                  {Math.round(step.share * 100)}% of New
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
