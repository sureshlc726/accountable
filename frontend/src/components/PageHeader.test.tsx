import { render, screen } from "@testing-library/react";
import { PageHeader } from "./PageHeader";

test("shows the title with its subtitle, what comes before it and its actions", () => {
  render(
    <PageHeader
      title="Deals"
      subtitle="Every potential sale"
      before={<span>Back to the board</span>}
      actions={<button type="button">Add deal</button>}
    />,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
  expect(screen.getByText("Every potential sale")).toBeInTheDocument();
  expect(screen.getByText("Back to the board")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
});

test("a title on its own shows nothing else", () => {
  const { container } = render(<PageHeader title="Pipeline" />);
  expect(screen.getByRole("heading", { level: 1, name: "Pipeline" })).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  expect(container).toHaveTextContent(/^Pipeline$/);
});
