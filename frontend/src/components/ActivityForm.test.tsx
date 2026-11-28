import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { activity } from "../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../test/render";
import { ActivityEditDialog, ActivityForm } from "./ActivityForm";

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");
const refused = (fields: Record<string, string>) =>
  Response.json({ detail: "Check the highlighted fields.", fields }, { status: 422 });

function renderLogForm(postActivity: () => unknown = () => activity({ id: 9 })) {
  const calls = mockApi({ "POST /api/activities": postActivity });
  renderWithApp(
    <>
      <ActivityForm target={{ deal_id: 4 }} />
      <Toaster />
    </>,
  );
  const form = screen.getByRole("form", { name: "Log activity" });
  return { calls, form, user: userEvent.setup() };
}

describe("logging an activity", () => {
  test("starts as a note dated today, from meta (R-REC-6)", () => {
    const { form } = renderLogForm();
    expect(within(form).getByRole("radio", { name: "Note" })).toHaveAttribute("aria-checked", "true");
    expect(within(form).getByLabelText("Date")).toHaveValue("2026-11-27");
    expect(within(form).getByLabelText("Follow-up date (optional)")).toHaveValue("");
  });

  test("a description is required, in plain words (R-REC-1)", async () => {
    const { calls, form, user } = renderLogForm();
    await user.type(within(form).getByLabelText("What happened"), "   ");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    expect(await within(form).findByText("Describe what happened")).toBeInTheDocument();
    expect(within(form).getByLabelText("What happened")).toHaveAttribute("aria-invalid", "true");
    expect(saves(calls)).toEqual([]);
  });

  test("saves the activity on the record it was logged on, then clears for the next one (R-PAGE-3)", async () => {
    const { calls, form, user } = renderLogForm();
    await user.click(within(form).getByRole("radio", { name: "Call" }));
    await user.type(within(form).getByLabelText("What happened"), "  Talked pricing  ");
    await user.type(within(form).getByLabelText("Follow-up date (optional)"), "2026-12-01");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));

    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(saves(calls)).toEqual([
      {
        method: "POST",
        path: "/api/activities",
        body: {
          deal_id: 4,
          type: "call",
          description: "Talked pricing",
          occurred_on: "2026-11-27",
          follow_up_on: "2026-12-01",
          done: false,
        },
      },
    ]);
    // The form is ready for the next one, keeping the type just used.
    expect(within(form).getByLabelText("What happened")).toHaveValue("");
    expect(within(form).getByLabelText("Follow-up date (optional)")).toHaveValue("");
    expect(within(form).getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "true");
  });

  test("with no follow-up date, none is sent", async () => {
    const { calls, form, user } = renderLogForm();
    await user.type(within(form).getByLabelText("What happened"), "Sent the brochure");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(saves(calls)).toHaveLength(1));
    expect(saves(calls)[0]?.body).toMatchObject({ type: "note", follow_up_on: null });
  });

  test("while saving, the button says so and can't be pressed twice", async () => {
    const { form, user } = renderLogForm();
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (answer = resolve)));
    await user.type(within(form).getByLabelText("What happened"), "Sent the brochure");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    expect(await within(form).findByRole("button", { name: "Saving…" })).toBeDisabled();

    answer(Response.json(activity({ id: 9 })));
    expect(await within(form).findByRole("button", { name: "Log activity" })).toBeEnabled();
  });

  test("a refused save keeps what was typed and explains why (R-Q-4)", async () => {
    const { form, user } = renderLogForm(() => refused({ description: "Describe it in under 2,000 characters" }));
    await user.type(within(form).getByLabelText("What happened"), "Very long notes");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
    expect(within(form).getByText("Describe it in under 2,000 characters")).toBeInTheDocument();
    expect(within(form).getByLabelText("What happened")).toHaveValue("Very long notes");
  });
});

describe("editing an activity", () => {
  function renderEditDialog(patchActivity: () => unknown = () => activity()) {
    const calls = mockApi({ "PATCH /api/activities/:id": patchActivity });
    const onOpenChange = vi.fn();
    const existing = activity({ id: 6, type: "email", description: "Sent the quote", follow_up_on: "2026-12-02" });
    renderWithApp(
      <>
        <ActivityEditDialog activity={existing} onOpenChange={onOpenChange} />
        <Toaster />
      </>,
    );
    const dialog = screen.getByRole("dialog", { name: "Edit activity" });
    return { calls, dialog, onOpenChange, user: userEvent.setup() };
  }

  test("starts from the activity as it is", () => {
    const { dialog } = renderEditDialog();
    expect(within(dialog).getByRole("radio", { name: "Email" })).toHaveAttribute("aria-checked", "true");
    expect(within(dialog).getByLabelText("What happened")).toHaveValue("Sent the quote");
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-11-27");
    expect(within(dialog).getByLabelText("Follow-up date")).toHaveValue("2026-12-02");
  });

  test("an activity without a follow-up starts with the follow-up date blank", () => {
    mockApi({});
    renderWithApp(<ActivityEditDialog activity={activity({ follow_up_on: null })} onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Follow-up date")).toHaveValue("");
  });

  test("sends only what changed, then closes (R-REC-7)", async () => {
    const { calls, dialog, onOpenChange, user } = renderEditDialog();
    await user.click(within(dialog).getByRole("radio", { name: "Call" }));
    await user.clear(within(dialog).getByLabelText("Follow-up date"));
    await user.click(within(dialog).getByRole("button", { name: "Save activity" }));

    expect(await screen.findByText("Activity saved")).toBeInTheDocument();
    expect(saves(calls)).toEqual([
      { method: "PATCH", path: "/api/activities/6", body: { type: "call", follow_up_on: null } },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("a description and a date are required (R-REC-1)", async () => {
    const { calls, dialog, user } = renderEditDialog();
    await user.clear(within(dialog).getByLabelText("What happened"));
    await user.clear(within(dialog).getByLabelText("Date"));
    await user.click(within(dialog).getByRole("button", { name: "Save activity" }));
    expect(await within(dialog).findByText("Describe what happened")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the date")).toBeInTheDocument();
    expect(saves(calls)).toEqual([]);
  });

  test("a refused save stays open and shows why (R-Q-4)", async () => {
    const { dialog, onOpenChange, user } = renderEditDialog(() => refused({ occurred_on: "Enter a real date" }));
    await user.type(within(dialog).getByLabelText("What happened"), " and the terms");
    await user.click(within(dialog).getByRole("button", { name: "Save activity" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
    expect(within(dialog).getByText("Enter a real date")).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Save activity" })).toBeEnabled());
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
