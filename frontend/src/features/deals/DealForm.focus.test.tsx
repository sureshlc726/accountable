import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { organization } from "../../test/fixtures";
import { mockApi, renderWithApp } from "../../test/render";
import { DealForm } from "./DealForm";

// Keyboard users land where they'll type first: the dialog and the picker move focus in
// themselves when they open (R-Q-3).

test("opening the form puts the cursor in the name field", async () => {
  mockApi({ "GET /api/organizations": () => [], "GET /api/contacts": () => [] });
  renderWithApp(<DealForm open onOpenChange={vi.fn()} />);
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
});

test("opening a picker puts the cursor in its search box", async () => {
  mockApi({ "GET /api/organizations": () => [organization()], "GET /api/contacts": () => [] });
  const user = userEvent.setup();
  renderWithApp(<DealForm open onOpenChange={vi.fn()} />);
  await user.click(screen.getByLabelText("Organization"));
  await waitFor(() => expect(screen.getByPlaceholderText("Search organizations")).toHaveFocus());
});
