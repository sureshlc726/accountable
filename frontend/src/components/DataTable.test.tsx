import { createColumnHelper } from "@tanstack/react-table";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderWithApp } from "../test/render";
import { DataTable, matchesSearch } from "./DataTable";

type Row = { id: number; name: string; email: string | null; city: string };
const column = createColumnHelper<Row>();
const columns = [column.accessor("name", { header: "Name" }), column.accessor("city", { header: "City" })];
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  name: `Person ${String(i + 1).padStart(2, "0")}`,
  email: i === 27 ? "Zed@Example.com" : null,
  city: i % 2 ? "Sydney" : "Oslo",
}));

function renderTable() {
  return renderWithApp(
    <DataTable
      data={rows}
      columns={columns}
      searchValues={(r) => [r.name, r.email, r.city]}
      searchLabel="Search people"
      noun="people"
      addLabel="Add person"
      onAdd={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      rowName={(r) => r.name}
      initialSort={[{ id: "name", desc: false }]}
    />,
  );
}

const bodyRows = () => screen.getAllByRole("row").slice(1);

test("search is case-insensitive and matches anywhere in any listed field", () => {
  expect(matchesSearch(["Ana Ruiz", null, "ana@example.com"], "RUIZ")).toBe(true);
  expect(matchesSearch(["Ana Ruiz", null], "xyz")).toBe(false);
  expect(matchesSearch(["Ana"], "  ")).toBe(true);
});

test("25 rows per page, with a count, and search covers every page", async () => {
  const user = userEvent.setup();
  renderTable();
  expect(bodyRows()).toHaveLength(25);
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Showing 26–30 of 30")).toBeInTheDocument();
  expect(bodyRows()).toHaveLength(5);

  // Person 28 is on page 2 and only its email matches.
  await user.type(screen.getByPlaceholderText("Search people"), "zed@EXAMPLE");
  expect(screen.getByText("Showing 1–1 of 1")).toBeInTheDocument();
  expect(within(bodyRows()[0]!).getByText("Person 28")).toBeInTheDocument();
});

test("clicking a heading sorts ascending, then descending", async () => {
  const user = userEvent.setup();
  renderTable();
  expect(within(bodyRows()[0]!).getByText("Person 01")).toBeInTheDocument();
  const nameHeader = screen.getByRole("columnheader", { name: /Name/ });
  expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
  await user.click(within(nameHeader).getByRole("button"));
  expect(nameHeader).toHaveAttribute("aria-sort", "descending");
  expect(within(bodyRows()[0]!).getByText("Person 30")).toBeInTheDocument();
  await user.click(within(screen.getByRole("columnheader", { name: /City/ })).getByRole("button"));
  expect(within(bodyRows()[0]!).getByText("Oslo")).toBeInTheDocument();
});

test("no matches says so and can clear the search", async () => {
  const user = userEvent.setup();
  renderTable();
  await user.type(screen.getByPlaceholderText("Search people"), "nobody");
  expect(screen.getByText("No people match 'nobody'")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
});

test("each row has Edit and Delete", () => {
  renderTable();
  expect(screen.getByRole("button", { name: "Edit Person 01" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete Person 01" })).toBeInTheDocument();
});

/** A table whose rows the test can replace, as a refetch after a save would. */
function Refetching() {
  const [data, setData] = useState(rows);
  return (
    <>
      <button type="button" onClick={() => setData((d) => [...d])}>
        Refetch
      </button>
      <button type="button" onClick={() => setData((d) => d.slice(0, 25))}>
        Remove page 2
      </button>
      <DataTable
        data={data}
        columns={columns}
        searchValues={(r) => [r.name, r.email, r.city]}
        searchLabel="Search people"
        noun="people"
        addLabel="Add person"
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        rowName={(r) => r.name}
        initialSort={[{ id: "name", desc: false }]}
      />
    </>
  );
}

test("stays on the same page when the rows are refetched", async () => {
  const user = userEvent.setup();
  renderWithApp(<Refetching />);
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("button", { name: "Refetch" }));
  expect(screen.getByText("Showing 26–30 of 30")).toBeInTheDocument();
});

test("moves to the last page that still has rows when the current page empties", async () => {
  const user = userEvent.setup();
  renderWithApp(<Refetching />);
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("button", { name: "Remove page 2" }));
  expect(screen.getByText("Showing 1–25 of 25")).toBeInTheDocument();
  expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
});

test("sorting goes back to page 1", async () => {
  const user = userEvent.setup();
  renderTable();
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(within(screen.getByRole("columnheader", { name: /City/ })).getByRole("button"));
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
});
