import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderWithApp } from "../test/render";
import { NotFound } from "./NotFound";

beforeEach(() => {
  mockApi({});
});

test("an unknown page says it wasn't found and links back to the dashboard", async () => {
  const { router } = renderWithApp(<NotFound />, { path: "/nowhere", at: "/nowhere" });
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  expect(screen.getByText("It may have been deleted, or the link is wrong.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
  expect(router.state.location.pathname).toBe("/");
});

test("a missing record names what wasn't found", () => {
  renderWithApp(<NotFound what="Deal" />);
  expect(screen.getByRole("heading", { name: "Deal not found" })).toBeInTheDocument();
});
