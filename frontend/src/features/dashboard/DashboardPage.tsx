import { Check } from "lucide-react";
import { useMeta } from "../../api/meta";
import { useDashboard } from "../../api/queries";
import { ErrorPanel, LoadingPanel, Money, plural } from "../../components/Display";
import { PageHeader } from "../../components/PageHeader";
import { formatLongDay } from "../../lib/dates";
import { Funnel, RevenueChart, WonLostChart } from "./Charts";
import styles from "./Dashboard.module.css";
import { FollowUps } from "./FollowUps";
import { RecentActivity } from "./RecentActivity";

export function DashboardPage() {
  const meta = useMeta();
  const { data, error, isLoading } = useDashboard();
  return (
    <>
      <PageHeader title="Dashboard" subtitle={formatLongDay(meta.today)} />
      {error ? (
        <ErrorPanel error={error} />
      ) : isLoading || !data ? (
        <LoadingPanel rows={10} />
      ) : (
        <>
          <section className={`panel ${styles.hero}`} aria-label="Key figures">
            <div className={styles.figs}>
              <div data-testid="won-figure">
                <div className={styles.label}>Won, last 12 months</div>
                <div className={styles.leadValue}>
                  <Money cents={data.figures.won_value_cents} short />
                </div>
                <span className={styles.chip}>
                  <Check size={14} aria-hidden="true" />
                  {plural(data.figures.won_count, "deal")} won
                </span>
              </div>
              <div className={styles.sep} />
              <div className={styles.grid2}>
                <div data-testid="open-figure">
                  <div className={styles.label}>Open pipeline</div>
                  <div className={styles.value}>
                    <Money cents={data.figures.open_value_cents} short />
                  </div>
                  <div className={styles.note}>{plural(data.figures.open_count, "open deal")}</div>
                </div>
                <div data-testid="expected-figure">
                  <div className={styles.label}>Expected revenue</div>
                  <div className={styles.value}>
                    <Money cents={data.figures.expected_revenue_cents} short />
                  </div>
                  <div className={styles.note}>Value × probability</div>
                </div>
                <div data-testid="win-rate-figure">
                  <div className={styles.label}>Win rate</div>
                  <div className={`mono ${styles.value}`}>
                    {data.figures.win_rate === null ? "—" : `${Math.round(data.figures.win_rate * 100)}%`}
                  </div>
                  <div className={styles.note}>
                    {data.figures.won_count} won, {data.figures.lost_count} lost
                  </div>
                </div>
                <div data-testid="follow-ups-figure">
                  <div className={styles.label}>Follow-ups due</div>
                  <div className={`mono ${styles.value}`}>{data.figures.follow_ups_due}</div>
                  <div className={styles.note}>
                    <span className={data.figures.follow_ups_overdue ? styles.overdue : ""}>
                      {data.figures.follow_ups_overdue}
                    </span>{" "}
                    overdue
                  </div>
                </div>
              </div>
            </div>
            <div>
              <h2>Revenue won by month</h2>
              <p className="hint" style={{ marginBottom: 6 }}>
                By close date, last 12 months
              </p>
              <RevenueChart months={data.months} />
            </div>
          </section>
          <div className={styles.grid2}>
            <section className="panel" aria-label="Sales funnel">
              <div className={styles.panelHead}>
                <h2>Sales funnel</h2>
                <p className="hint">
                  Value reaching each stage: open deals and deals won in the last 12 months. Lost deals are left out.
                </p>
              </div>
              <Funnel steps={data.funnel} />
            </section>
            <section className="panel" aria-label="Deals won and lost">
              <div className={styles.panelHead}>
                <h2>Deals won and lost</h2>
                <p className="hint">Number of deals closed each month</p>
              </div>
              <WonLostChart months={data.months} />
            </section>
          </div>
          <div className={styles.grid2}>
            <FollowUps items={data.follow_ups} />
            <RecentActivity entries={data.recent} />
          </div>
        </>
      )}
    </>
  );
}
