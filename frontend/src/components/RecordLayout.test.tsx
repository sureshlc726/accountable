import { screen, within } from "@testing-library/react";
import { mockApi, renderWithApp } from "../test/render";
import { Details, RecordHeader } from "./RecordLayout";

beforeEach(() => {
  mockApi({});
});

test("a record's header shows where it is, its name, pills and actions (R-PAGE-2)", () => {
  renderWithApp(
    <RecordHeader
      section="Contacts"
      sectionTo="/contacts"
      title="Ana Ruiz"
      pills={<span>Lead</span>}
      actions={<button type="button">Edit</button>}
    />,
  );
  const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(within(breadcrumb).getByRole("link", { name: "Contacts" })).toHaveAttribute("href", "/contacts");
  expect(breadcrumb).toHaveTextContent("Contacts / Ana Ruiz");
  expect(screen.getByRole("heading", { level: 1, name: "Ana Ruiz" })).toBeInTheDocument();
  expect(screen.getByText("Lead")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
});

test("details list each label with its value, and a dash when there's none", () => {
  renderWithApp(
    <Details
      items={[
        ["Email", "ana@northwind.com"],
        ["Phone", null],
      ]}
    />,
  );
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(["Email", "Phone"]);
  expect(screen.getAllByRole("definition").map((value) => value.textContent)).toEqual(["ana@northwind.com", "—"]);
});
