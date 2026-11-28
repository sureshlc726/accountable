import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Field, FormDialog } from "./FormDialog";

function renderDialog(props: Partial<ComponentProps<typeof FormDialog>> = {}) {
  const onOpenChange = vi.fn();
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
  render(
    <FormDialog
      open
      onOpenChange={onOpenChange}
      title="Add organization"
      submitLabel="Save organization"
      onSubmit={onSubmit}
      {...props}
    >
      <Field label="Name" htmlFor="org-name">
        <input id="org-name" />
      </Field>
    </FormDialog>,
  );
  return { onOpenChange, onSubmit, user: userEvent.setup() };
}

test("a form in a dialog, with its title and fields", () => {
  renderDialog({ description: "The companies we do business with." });
  expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  expect(screen.getByText("The companies we do business with.")).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("Enter in a field saves the form", async () => {
  const { onSubmit, user } = renderDialog();
  await user.type(screen.getByLabelText("Name"), "Northwind{Enter}");
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test("Cancel closes the dialog without saving", async () => {
  const { onOpenChange, onSubmit, user } = renderDialog();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a refused save shows its message at the top of the form (R-Q-4)", () => {
  renderDialog({ formError: "Couldn't save the organization. Try again." });
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save the organization. Try again.");
});

test("while saving, the save button says so and can't be pressed twice", () => {
  renderDialog({ submitting: true });
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Save organization" })).toBeNull();
});

test("a field shows its hint until it has an error, which replaces the hint (R-REC-1)", () => {
  const { rerender } = render(
    <Field label="Website" htmlFor="website" hint="Such as northwind.com">
      <input id="website" />
    </Field>,
  );
  expect(screen.getByText("Such as northwind.com")).toBeInTheDocument();
  rerender(
    <Field label="Website" htmlFor="website" hint="Such as northwind.com" error="Enter a valid website">
      <input id="website" />
    </Field>,
  );
  expect(screen.getByText("Enter a valid website")).toBeInTheDocument();
  expect(screen.queryByText("Such as northwind.com")).toBeNull();
});
