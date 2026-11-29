import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import type { TimelineEntry } from "../api/types";
import { activity, activityEntry } from "../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../test/render";
import { Timeline } from "./Timeline";

type Routes = Parameters<typeof mockApi>[0];

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");
const serverError = () => new Response("Internal Server Error", { status: 500 });

function renderTimeline(entries: TimelineEntry[], routes: Routes = {}) {
  const calls = mockApi({
    "PATCH /api/activities/:id": () => activity(),
    "DELETE /api/activities/:id": () => undefined,
    ...routes,
  });
  renderWithApp(
    <>
      <Timeline entries={entries} target={{ deal_id: 3 }} />
      <Toaster />
    </>,
  );
  return { calls, user: userEvent.setup() };
}

const openFollowUp = activity({ id: 4, description: "Send the contract", follow_up_on: "2026-11-30" });
const doneFollowUp = activity({ id: 5, description: "Chase signature", follow_up_on: "2026-11-20", done: true });

test("with nothing logged yet, it says so under the log form (R-PAGE-2)", () => {
  renderTimeline([]);
  expect(screen.getByRole("form", { name: "Log activity" })).toBeInTheDocument();
  expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
});

test("each activity shows its type and when it happened, relative to today (R-REC-6)", () => {
  renderTimeline([
    activityEntry(activity({ id: 1, type: "email", description: "Sent the quote", occurred_on: "2026-11-26" })),
    activityEntry(activity({ id: 2, type: "note", description: "Budget approved", occurred_on: "2026-11-10" })),
  ]);
  const [first, second] = screen.getAllByRole("listitem");
  expect(within(first!).getByText("Email · Yesterday · by Sam Okafor")).toBeInTheDocument();
  expect(within(second!).getByText("Note · 10 Nov · by Sam Okafor")).toBeInTheDocument();
});

test("marking a follow-up done saves it and confirms", async () => {
  const { calls, user } = renderTimeline([activityEntry(openFollowUp)]);
  await user.click(screen.getByRole("button", { name: "Mark done" }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(saves(calls)).toEqual([{ method: "PATCH", path: "/api/activities/4", body: { done: true } }]);
});

test("a done follow-up can be reopened", async () => {
  const { calls, user } = renderTimeline([activityEntry(doneFollowUp)]);
  await user.click(screen.getByRole("button", { name: "Mark not done" }));
  expect(await screen.findByText("Follow-up reopened")).toBeInTheDocument();
  expect(saves(calls)).toEqual([{ method: "PATCH", path: "/api/activities/5", body: { done: false } }]);
});

test("when marking done fails, a message explains why (R-Q-4)", async () => {
  const { user } = renderTimeline([activityEntry(openFollowUp)], { "PATCH /api/activities/:id": serverError });
  await user.click(screen.getByRole("button", { name: "Mark done" }));
  expect(await screen.findByText("Couldn't save the activity. Try again.")).toBeInTheDocument();
});

test("Edit opens the activity in a dialog, which closes on Cancel (R-REC-7)", async () => {
  const { user } = renderTimeline([activityEntry(openFollowUp)]);
  await user.click(screen.getByRole("button", { name: "Edit activity" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
  expect(within(dialog).getByLabelText("What happened")).toHaveValue("Send the contract");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("deleting an activity asks first, then deletes only that activity (R-DEL-4)", async () => {
  const { calls, user } = renderTimeline([activityEntry(openFollowUp)]);
  await user.click(screen.getByRole("button", { name: "Delete activity" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete this activity?" });
  expect(within(confirm).getByText("Only this activity will be deleted.")).toBeInTheDocument();
  expect(saves(calls)).toEqual([]);

  await user.click(within(confirm).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
  expect(saves(calls)).toEqual([{ method: "DELETE", path: "/api/activities/4", body: undefined }]);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});

test("cancelling a delete keeps the activity (R-DEL-4)", async () => {
  const { calls, user } = renderTimeline([activityEntry(openFollowUp)]);
  await user.click(screen.getByRole("button", { name: "Delete activity" }));
  await user.click(await screen.findByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(saves(calls)).toEqual([]);
});

test("when a delete fails, the dialog stays open and a message explains why (R-Q-4)", async () => {
  const { user } = renderTimeline([activityEntry(openFollowUp)], { "DELETE /api/activities/:id": serverError });
  await user.click(screen.getByRole("button", { name: "Delete activity" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete this activity?" });
  await user.click(within(confirm).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Couldn't delete the activity. Try again.")).toBeInTheDocument();
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
});
