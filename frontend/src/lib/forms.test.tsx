import { act, render, screen } from "@testing-library/react";
import { Toaster } from "sonner";
import { ApiError } from "../api/client";
import { blankToNull, changedOnly, showSaveError, toastError } from "./forms";

test("blank text is saved as empty, and other text is trimmed", () => {
  expect(blankToNull("  ")).toBeNull();
  expect(blankToNull("")).toBeNull();
  expect(blankToNull(null)).toBeNull();
  expect(blankToNull(undefined)).toBeNull();
  expect(blankToNull("  Retail ")).toBe("Retail");
});

test("an edit sends only the fields the user changed", () => {
  const values = { name: "Northwind Ltd", industry: "Retail", website: null };
  expect(changedOnly(values, { industry: true, website: false })).toEqual({ industry: "Retail" });
  expect(changedOnly(values, {})).toEqual({});
});

test("a refused save puts each message next to its field and returns the form's message (R-REC-1)", () => {
  const setError = vi.fn();
  const error = new ApiError("Check the highlighted fields.", 422, {
    email: "Enter a valid email",
    unknown_field: "Not on this form",
  });
  expect(showSaveError(error, setError, ["name", "email"])).toBe("Check the highlighted fields.");
  expect(setError).toHaveBeenCalledTimes(1);
  expect(setError).toHaveBeenCalledWith("email", { message: "Enter a valid email" });
});

test("an unexpected failure still gives the user a plain message (R-Q-4)", () => {
  const setError = vi.fn();
  expect(showSaveError(new Error("boom"), setError, ["name"])).toBe("Couldn't save. Try again.");
  expect(setError).not.toHaveBeenCalled();
});

test("a failed action shows its message in a toast (R-Q-4)", async () => {
  render(<Toaster />);
  act(() => toastError(new ApiError("Couldn't delete the deal. Try again."), "Couldn't delete."));
  expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument();
});

test("a failure without a message shows the fallback in a toast (R-Q-4)", async () => {
  render(<Toaster />);
  act(() => toastError("not an error", "Couldn't save the activity."));
  expect(await screen.findByText("Couldn't save the activity.")).toBeInTheDocument();
});
