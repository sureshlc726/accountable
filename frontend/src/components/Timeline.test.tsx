import { screen, within } from "@testing-library/react";
import { activity, activityEntry } from "../test/fixtures";
import { mockApi, renderWithApp } from "../test/render";
import type { TimelineEntry } from "../api/types";
import { Timeline } from "./Timeline";

function renderTimeline(entries: TimelineEntry[]) {
  mockApi({});
  renderWithApp(<Timeline entries={entries} target={{ contact_id: 1 }} showDeal />);
}

test("follow-up states: upcoming, due today, overdue and done", () => {
  renderTimeline([
    activityEntry(activity({ id: 1, description: "Upcoming", follow_up_on: "2026-11-30" })),
    activityEntry(activity({ id: 2, description: "Due today", follow_up_on: "2026-11-27" })),
    activityEntry(activity({ id: 3, description: "Late one", follow_up_on: "2026-11-24" })),
    activityEntry(activity({ id: 4, description: "Finished", follow_up_on: "2026-11-20", done: true })),
    activityEntry(activity({ id: 5, description: "No follow-up" })),
  ]);
  expect(screen.getByText("Follow-up 30 Nov")).toBeInTheDocument();
  expect(screen.getByText("Follow-up due today")).toBeInTheDocument();
  expect(screen.getByText("Follow-up overdue 3 days")).toBeInTheDocument();
  expect(screen.getByText("Follow-up done")).toBeInTheDocument();
  // Mark done for open follow-ups, Mark not done for a done one, nothing without a follow-up.
  expect(screen.getAllByRole("button", { name: "Mark done" })).toHaveLength(3);
  expect(screen.getAllByRole("button", { name: "Mark not done" })).toHaveLength(1);
});

test("stage-change entries have no Edit or Delete; activities have both", () => {
  const change: TimelineEntry = {
    kind: "stage_change",
    id: 7,
    date: "2026-11-27",
    entered_at: "2026-11-27T02:00:00Z",
    activity: null,
    from_stage: "proposal",
    to_stage: "negotiation",
    deal_id: 3,
    deal_name: "POS rollout",
  };
  renderTimeline([
    change,
    activityEntry(activity({ id: 1, description: "Intro call", deal_id: 3, deal_name: "POS rollout" })),
  ]);
  const items = screen.getAllByRole("listitem");
  expect(within(items[0]!).getByText("Moved from Proposal to Negotiation")).toBeInTheDocument();
  expect(within(items[0]!).queryByRole("button")).toBeNull();
  expect(within(items[1]!).getByRole("button", { name: "Edit activity" })).toBeInTheDocument();
  expect(within(items[1]!).getByRole("button", { name: "Delete activity" })).toBeInTheDocument();
  // On a contact's timeline, an activity on a deal links to the deal.
  expect(within(items[1]!).getByRole("link", { name: "POS rollout" })).toHaveAttribute("href", "/deals/3");
});

test("each activity says who logged it (R-AUTH-9)", () => {
  renderTimeline([
    activityEntry(activity({ id: 1, description: "Called", created_by_name: "Ana Ruiz" })),
    activityEntry(activity({ id: 2, description: "Old note", type: "note", created_by_name: null })),
  ]);
  expect(screen.getByText(/Call · Today · by Ana Ruiz/)).toBeInTheDocument();
  expect(screen.getByText(/^Note · Today$/)).toBeInTheDocument();
});
