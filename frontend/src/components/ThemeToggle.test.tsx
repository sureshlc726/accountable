import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setMode } from "../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;

function renderToggle() {
  const view = render(<ThemeToggle />);
  // The icon is hidden from assistive tech, so it's found by test id rather than by role.
  return { ...view, icon: (name: string) => screen.queryByTestId(`${name}-icon`) };
}

beforeEach(() => {
  setMode("light");
  localStorage.clear();
});

test("in light mode it shows a moon, labelled Switch to dark mode", () => {
  const { icon } = renderToggle();
  expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
  expect(icon("moon")).toBeInTheDocument();
  expect(screen.getByRole("button").closest("[data-tip]")).toHaveAttribute("data-tip", "Switch to dark mode");
});

test("a click turns dark mode on, saves it, and shows a sun labelled Switch to light mode", async () => {
  const { icon } = renderToggle();
  await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("accountable.mode")).toBe("dark");
  expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  expect(icon("sun")).toBeInTheDocument();
  expect(icon("moon")).not.toBeInTheDocument();
  expect(screen.getByRole("button").closest("[data-tip]")).toHaveAttribute("data-tip", "Switch to light mode");
});

test("a second click goes back to light", async () => {
  renderToggle();
  await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  await userEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
  expect(html).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem("accountable.mode")).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
});

test("it works from the keyboard, with Enter and Space", async () => {
  renderToggle();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(html).toHaveAttribute("data-theme", "dark");
  await userEvent.keyboard(" ");
  expect(html).not.toHaveAttribute("data-theme");
});
