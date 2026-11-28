import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "../api/client";

/** Blank text becomes null, so a cleared field is saved as empty. */
export const blankToNull = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
};

/** Only the fields the user changed, for PATCH requests. */
export function changedOnly<T extends Record<string, unknown>>(
  values: T,
  dirty: Partial<Record<keyof T, unknown>>,
): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(dirty) as (keyof T)[]) {
    if (dirty[key]) result[key] = values[key];
  }
  return result;
}

/** Shows a failed save: field messages next to their fields, and a message for the form. */
export function showSaveError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldNames: string[],
): string {
  if (error instanceof ApiError) {
    for (const [field, message] of Object.entries(error.fields)) {
      if (fieldNames.includes(field)) setError(field as Path<T>, { message });
    }
    return error.message;
  }
  return "Couldn't save. Try again.";
}

export function toastError(error: unknown, fallback: string): void {
  toast.error(error instanceof Error ? error.message : fallback, {
    style: { background: "var(--alert-deep)", color: "var(--on-deep)", border: 0 },
  });
}
