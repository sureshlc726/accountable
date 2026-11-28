import { screen, within } from "@testing-library/react";
import type { FunnelStep, MonthPoint } from "../../api/types";
import { formatMonth } from "../../lib/dates";
import { renderWithApp } from "../../test/render";
import { Funnel, RevenueChart, WonLostChart } from "./Charts";

// Dec 2025 to Nov 2026, with the best month in Jun.
const months: MonthPoint[] = Array.from({ length: 12 }, (_, i) => {
  const month = new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 10);
  return {
    month,
    revenue_won_cents: i === 6 ? 9_000_000 : 1_000_000,
    won_count: i % 3,
    lost_count: i === 0 ? 2 : 0,
  };
});

const funnel: FunnelStep[] = [
  { stage: "new", value_cents: 100_000_000, share: 1 },
  { stage: "qualified", value_cents: 75_000_000, share: 0.75 },
  { stage: "proposal", value_cents: 50_000_000, share: 0.5 },
  { stage: "negotiation", value_cents: 30_000_000, share: 0.3 },
  { stage: "won", value_cents: 12_500_000, share: 0.125 },
];

// jsdom has no layout, so give every element a width, as a browser would.
function layOutAt(width: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, width, 300));
}

afterEach(() => {
  vi.restoreAllMocks();
});

// The axis labels drawn in a chart, with where each one sits. Long labels wrap onto lines.
const axisLabels = (figure: HTMLElement) =>
  [...figure.querySelectorAll("svg text")].map((label) => ({
    text: [...label.querySelectorAll("tspan")].map((line) => line.textContent).join(" "),
    x: label.getAttribute("x"),
  }));

const summary = (name: string) => screen.getByRole("figure", { name }).querySelector("figcaption")!;

describe("Revenue won (R-DASH-2)", () => {
  test("a text summary gives the total, the best month and every month", () => {
    layOutAt(800);
    renderWithApp(<RevenueChart months={months} />);
    const text = summary("Revenue won by month");
    expect(text).toHaveTextContent("Revenue won over the last 12 months: US$200,000 in all.");
    expect(text).toHaveTextContent("The best month was Jun 26 with US$90,000.");
    expect(text).toHaveTextContent("Dec 25: US$10,000; Jan 26: US$10,000;");
    expect(text).toHaveTextContent("Nov 26: US$10,000.");
  });

  test("the chart labels each month, and the line ends with a dot on the current month", () => {
    layOutAt(800);
    renderWithApp(<RevenueChart months={months} />);
    const figure = screen.getByRole("figure", { name: "Revenue won by month" });
    const labels = axisLabels(figure);
    expect(labels.map((label) => label.text)).toEqual(months.map((m) => formatMonth(m.month)));
    const dots = figure.querySelectorAll("circle");
    expect(dots).toHaveLength(1);
    expect(dots[0]!.getAttribute("cx")).toBe(labels.at(-1)!.x);
  });

  test("until its width is known, only the summary is there", () => {
    layOutAt(0);
    renderWithApp(<RevenueChart months={months} />);
    expect(summary("Revenue won by month")).toBeInTheDocument();
    expect(screen.getByRole("figure", { name: "Revenue won by month" }).querySelector("svg")).toBeNull();
  });
});

describe("Deals won and lost (R-DASH-3)", () => {
  test("a text summary counts the deals won and lost, month by month", () => {
    layOutAt(600);
    renderWithApp(<WonLostChart months={months} />);
    const text = summary("Deals won and lost by month");
    expect(text).toHaveTextContent("Over the last 12 months, 12 deals were won and 2 were lost.");
    expect(text).toHaveTextContent("Dec 25: 0 won, 2 lost; Jan 26: 1 won, 0 lost;");
  });

  test("the chart has a legend and a short label for each month", () => {
    layOutAt(600);
    renderWithApp(<WonLostChart months={months} />);
    const figure = screen.getByRole("figure", { name: "Deals won and lost by month" });
    expect(within(figure).getByText("Won")).toBeInTheDocument();
    expect(within(figure).getByText("Lost")).toBeInTheDocument();
    expect(axisLabels(figure).map((label) => label.text)).toEqual(months.map((m) => formatMonth(m.month).slice(0, 3)));
  });
});

describe("Sales funnel (R-DASH-4)", () => {
  test("each stage shows its value and its share of New", () => {
    layOutAt(600);
    renderWithApp(<Funnel steps={funnel} />);
    const chart = within(screen.getByRole("figure", { name: "Sales funnel" }));
    expect(chart.getByText("Qualified")).toBeInTheDocument();
    expect(chart.getByText("US$750K")).toBeInTheDocument();
    expect(chart.getByText("75% of New")).toBeInTheDocument();
    expect(chart.getByText("Won")).toBeInTheDocument();
    expect(chart.getByText("US$125K")).toBeInTheDocument();
    expect(chart.getByText("13% of New")).toBeInTheDocument();
  });

  test("a text summary lists the value reaching each stage", () => {
    layOutAt(600);
    renderWithApp(<Funnel steps={funnel} />);
    expect(summary("Sales funnel")).toHaveTextContent(
      "Value reaching each stage: New US$1,000,000, 100% of New; Qualified US$750,000, 75% of New; " +
        "Proposal US$500,000, 50% of New; Negotiation US$300,000, 30% of New; Won US$125,000, 13% of New.",
    );
  });

  test("until its width is known, only the summary is there", () => {
    layOutAt(0);
    renderWithApp(<Funnel steps={funnel} />);
    expect(screen.getByRole("figure", { name: "Sales funnel" }).querySelector("svg")).toBeNull();
  });
});
