import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { Dashboard } from "../../api/types";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { DashboardPage } from "./DashboardPage";

function dashboard(over: Partial<Dashboard["figures"]> = {}): Dashboard {
  return {
    today: "2026-11-27",
    figures: {
      won_value_cents: 124_000_000,
      won_count: 18,
      open_value_cents: 48_500_000,
      open_count: 23,
      expected_revenue_cents: 21_000_000,
      win_rate: 0.6,
      lost_count: 12,
      follow_ups_due: 5,
      follow_ups_overdue: 2,
      ...over,
    },
    months: Array.from({ length: 12 }, (_, i) => ({
      month: new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 10),
      revenue_won_cents: 10_000_000,
      won_count: 1,
      lost_count: 1,
    })),
    funnel: [
      { stage: "new", value_cents: 100_000_000, share: 1 },
      { stage: "won", value_cents: 40_000_000, share: 0.4 },
    ],
    follow_ups: [
      {
        activity_id: 31,
        type: "call",
        description: "Chase the signed contract",
        follow_up_on: "2026-11-25",
        days_overdue: 2,
        contact_id: 7,
        contact_name: "Ana Ruiz",
        deal_id: null,
        deal_name: null,
      },
    ],
    recent: [
      {
        kind: "activity",
        id: 41,
        type: "email",
        description: "Sent the revised quote",
        date: "2026-11-26",
        entered_at: "2026-11-26T10:00:00Z",
        contact_id: 7,
        contact_name: "Ana Ruiz",
      },
    ],
  };
}

function renderDashboard(routes: Record<string, (call: ApiCall) => unknown> = {}) {
  const calls = mockApi({ "GET /api/dashboard": () => dashboard(), ...routes });
  renderWithApp(
    <>
      <DashboardPage />
      <Toaster />
    </>,
  );
  return { calls, user: userEvent.setup() };
}

const keyFigure = (testId: string) => within(screen.getByRole("region", { name: "Key figures" })).getByTestId(testId);

test("the header gives today's date in full", () => {
  renderDashboard();
  expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
  expect(screen.getByText("Friday 27 November 2026")).toBeInTheDocument();
});

test("key figures: won, open pipeline, expected revenue, win rate and follow-ups due (R-DASH-1)", async () => {
  renderDashboard();
  await screen.findByRole("region", { name: "Key figures" });
  expect(keyFigure("won-figure")).toHaveTextContent("Won, last 12 monthsUS$1.24M18 deals won");
  expect(keyFigure("open-figure")).toHaveTextContent("Open pipelineUS$485K23 open deals");
  expect(keyFigure("expected-figure")).toHaveTextContent("Expected revenueUS$210K");
  expect(keyFigure("win-rate-figure")).toHaveTextContent("Win rate60%18 won, 12 lost");
  expect(keyFigure("follow-ups-figure")).toHaveTextContent("Follow-ups due52 overdue");
});

test("with nothing closed yet, the win rate is a dash, and a single deal reads in the singular (R-DASH-1)", async () => {
  renderDashboard({
    "GET /api/dashboard": () => dashboard({ win_rate: null, won_count: 1, lost_count: 0, follow_ups_overdue: 0 }),
  });
  await screen.findByRole("region", { name: "Key figures" });
  expect(keyFigure("win-rate-figure")).toHaveTextContent("Win rate—1 won, 0 lost");
  expect(keyFigure("won-figure")).toHaveTextContent("1 deal won");
  expect(keyFigure("follow-ups-figure")).toHaveTextContent("0 overdue");
});

test("shows the revenue chart, the funnel, won and lost, follow-ups and recent activity (R-DASH-2 to 6)", async () => {
  renderDashboard();
  await screen.findByRole("region", { name: "Key figures" });
  expect(screen.getByRole("figure", { name: "Revenue won by month" })).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: "Sales funnel" })).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: "Deals won and lost by month" })).toBeInTheDocument();
  expect(
    within(screen.getByRole("region", { name: "Follow-ups" })).getByText("Chase the signed contract"),
  ).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "Recent activity" })).getByText("Sent the revised quote"),
  ).toBeVisible();
});

test("when ticking a follow-up can't be saved, a message explains why (R-DASH-5)", async () => {
  const { calls, user } = renderDashboard({
    "PATCH /api/activities/:id": () => Response.json({ detail: "boom" }, { status: 500 }),
  });
  await user.click(await screen.findByRole("checkbox", { name: "Mark done: Chase the signed contract" }));
  expect(await screen.findByText("Couldn't save the activity. Try again.")).toBeInTheDocument();
  expect(calls).toContainEqual({ method: "PATCH", path: "/api/activities/31", body: { done: true } });
});

test("shows a loading panel, then a plain message if the dashboard can't be loaded", async () => {
  renderDashboard({ "GET /api/dashboard": () => Response.json({ detail: "boom" }, { status: 500 }) });
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the dashboard. Try again.");
});
