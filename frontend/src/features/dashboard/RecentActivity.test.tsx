import { screen, within } from "@testing-library/react";
import type { RecentEntry } from "../../api/types";
import { renderWithApp } from "../../test/render";
import { RecentActivity } from "./RecentActivity";

const entry = (id: number, over: Partial<RecentEntry> = {}): RecentEntry => ({
  kind: "activity",
  id,
  type: "call",
  description: `Entry ${id}`,
  date: "2026-11-27",
  entered_at: "2026-11-27T09:30:00Z",
  contact_id: 7,
  contact_name: "Ana Ruiz",
  ...over,
});

const items = () => within(screen.getByRole("region", { name: "Recent activity" })).getAllByRole("listitem");

test("lists activities and stage changes together, in the order given (R-DASH-6)", () => {
  renderWithApp(
    <RecentActivity
      entries={[
        entry(1, { description: "Called about the renewal" }),
        entry(2, {
          kind: "stage_change",
          type: null,
          description: "Fleet telematics moved to Negotiation",
          contact_id: null,
          contact_name: null,
          deal_id: 3,
          deal_name: "Fleet telematics",
          organization_id: 2,
          organization_name: "Halvorsen Freight",
        }),
        entry(3, { type: "email", description: "Sent the proposal" }),
      ]}
    />,
  );
  expect(items().map((item) => item.textContent)).toEqual([
    expect.stringContaining("Called about the renewal"),
    expect.stringContaining("Fleet telematics moved to Negotiation"),
    expect.stringContaining("Sent the proposal"),
  ]);
});

test("each entry links to its record, with its organization (R-DASH-6)", () => {
  renderWithApp(
    <RecentActivity
      entries={[
        entry(1, {
          deal_id: 3,
          deal_name: "Fleet telematics",
          contact_id: null,
          organization_id: 2,
          organization_name: "Halvorsen Freight",
        }),
        entry(2, { organization_id: 4, organization_name: "Brightwell Clinics" }),
      ]}
    />,
  );
  const [onDeal, onContact] = items();
  expect(onDeal).toHaveTextContent("Halvorsen Freight · Fleet telematics");
  expect(within(onDeal!).getByRole("link", { name: "Fleet telematics" })).toHaveAttribute("href", "/deals/3");
  expect(onContact).toHaveTextContent("Ana Ruiz · Brightwell Clinics");
  expect(within(onContact!).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
});

test("today's entries show the time; older ones show the day (R-DASH-6)", () => {
  renderWithApp(
    <RecentActivity
      entries={[
        entry(1),
        entry(2, { type: null, date: "2026-11-26" }),
        entry(3, { type: "note", date: "2026-11-02" }),
        entry(4, { date: "2025-12-30" }),
      ]}
    />,
  );
  const [today, yesterday, thisYear, lastYear] = items();
  expect(today).toHaveTextContent(/Today, \d{2}:\d{2}$/);
  expect(yesterday).toHaveTextContent(/Yesterday$/);
  expect(thisYear).toHaveTextContent(/2 Nov$/);
  expect(lastYear).toHaveTextContent(/30 Dec 2025$/);
});

test("says so when nothing has happened yet", () => {
  renderWithApp(<RecentActivity entries={[]} />);
  expect(screen.getByText("Nothing has happened yet")).toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

test("each activity says who logged it; stage changes don't (R-AUTH-9)", () => {
  renderWithApp(
    <RecentActivity
      entries={[
        entry(1, { created_by_name: "Ana Ruiz" }),
        entry(2, { kind: "stage_change", type: null, description: "Moved", created_by_name: null }),
      ]}
    />,
  );
  const [logged, moved] = items();
  expect(logged).toHaveTextContent("by Ana Ruiz");
  expect(moved).not.toHaveTextContent("by ");
});
