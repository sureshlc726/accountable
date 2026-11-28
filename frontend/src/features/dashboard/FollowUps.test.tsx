import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FollowUp } from "../../api/types";
import { activity } from "../../test/fixtures";
import { mockApi, renderWithApp } from "../../test/render";
import { FollowUps } from "./FollowUps";

const item = (id: number, due: string, over: Partial<FollowUp> = {}): FollowUp => ({
  activity_id: id,
  type: "call",
  description: `Follow-up ${id}`,
  follow_up_on: due,
  days_overdue: 0,
  contact_id: 7,
  contact_name: "Ana Ruiz",
  deal_id: null,
  deal_name: null,
  ...over,
});

test("overdue first with the days in Raspberry, then the next 7 days", () => {
  mockApi({});
  renderWithApp(
    <FollowUps
      items={[
        item(1, "2026-11-30"),
        item(2, "2026-11-24", { deal_id: 3, deal_name: "POS rollout", contact_id: null }),
        item(3, "2026-11-27"),
      ]}
    />,
  );
  const overdue = screen.getByRole("list", { name: "Overdue" });
  expect(within(overdue).getByText("Follow-up 2")).toBeInTheDocument();
  expect(within(overdue).getByText("3 days overdue").className).toMatch(/overdue/);
  expect(within(overdue).getByRole("link", { name: "POS rollout" })).toHaveAttribute("href", "/deals/3");
  const upcoming = screen.getByRole("list", { name: "Next 7 days" });
  expect(
    within(upcoming)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual([expect.stringContaining("Follow-up 3"), expect.stringContaining("Follow-up 1")]);
  expect(within(upcoming).getByText("Today")).toBeInTheDocument();
  expect(within(upcoming).getByText("Mon 30 Nov")).toBeInTheDocument();
  expect(within(upcoming).getAllByRole("link", { name: "Ana Ruiz" })[0]).toHaveAttribute("href", "/contacts/7");
});

test("ticking the box marks it done", async () => {
  const calls = mockApi({ "PATCH /api/activities/:id": () => activity({ id: 5, done: true }) });
  renderWithApp(<FollowUps items={[item(5, "2026-11-20")]} />);
  await userEvent.setup().click(screen.getByRole("checkbox", { name: "Mark done: Follow-up 5" }));
  await waitFor(() =>
    expect(calls).toContainEqual({ method: "PATCH", path: "/api/activities/5", body: { done: true } }),
  );
});

test("says so when nothing is due", () => {
  mockApi({});
  renderWithApp(<FollowUps items={[]} />);
  expect(screen.getByText("No follow-ups due in the next 7 days")).toBeInTheDocument();
});

test("each follow-up shows its organization, as in the mockup", () => {
  mockApi({});
  renderWithApp(
    <FollowUps
      items={[
        item(1, "2026-11-20", {
          deal_id: 3,
          deal_name: "Fleet telematics",
          contact_id: null,
          organization_id: 2,
          organization_name: "Halvorsen Freight",
        }),
        item(2, "2026-11-21", { organization_id: 4, organization_name: "Brightwell Clinics" }),
      ]}
    />,
  );
  const [onDeal, onContact] = within(screen.getByRole("list", { name: "Overdue" })).getAllByRole("listitem");
  expect(onDeal).toHaveTextContent("Halvorsen Freight · Fleet telematics");
  expect(within(onDeal!).getByRole("link", { name: "Halvorsen Freight" })).toHaveAttribute("href", "/organizations/2");
  expect(onContact).toHaveTextContent("Ana Ruiz · Brightwell Clinics");
});
