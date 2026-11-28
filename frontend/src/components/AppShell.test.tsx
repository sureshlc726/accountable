import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderWithApp } from "../test/render";
import { AppShell } from "./AppShell";

function renderShell(at = "/") {
  const calls = mockApi({ "GET /api/organizations": () => [], "GET /api/contacts": () => [] });
  renderWithApp(<AppShell />, { path: "*", at });
  return { calls, user: userEvent.setup() };
}

test("every page has the top bar above its content", () => {
  renderShell();
  expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
  expect(screen.getByRole("main")).toBeInTheDocument();
});

test("Add deal in the top bar opens the deal form, and Cancel closes it", async () => {
  const { calls, user } = renderShell("/contacts");
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  // The form offers the organizations and contacts to link the deal to.
  await waitFor(() =>
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining(["/api/organizations", "/api/contacts"])),
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("the pipeline board uses the whole window width", () => {
  renderShell("/pipeline");
  expect(screen.getByRole("main")).toHaveStyle({ maxWidth: "none" });
});

test("pages other than the pipeline stop at 1600px", () => {
  renderShell("/deals");
  expect(screen.getByRole("main")).toHaveStyle({ maxWidth: "1600px" });
});
