import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SearchResults } from "../../api/types";
import { mockApi, renderWithApp } from "../../test/render";
import { SearchBox } from "./SearchBox";

const NORTH: SearchResults = {
  organizations: [
    { id: 7, name: "Northwind Ltd", industry: "Retail" },
    { id: 8, name: "Dunorth Freight", industry: null },
  ],
  contacts: [],
  deals: [{ id: 21, name: "Northern expansion", stage: "proposal", organization_name: "Northwind Ltd" }],
};

function setup(answer: (q: string) => unknown = () => NORTH) {
  const calls = mockApi({ "GET /api/search": (call) => answer(new URL(call.path, "http://x").searchParams.get("q")!) });
  const view = renderWithApp(<SearchBox />, { path: "*", at: "/contacts" });
  return { ...view, calls, user: userEvent.setup(), box: screen.getByPlaceholderText("Search") };
}

const list = () => screen.getByRole("listbox");

test("results show in groups, in order, leaving out a group with no matches (R-SRCH-3)", async () => {
  const { user, box } = setup();
  await user.type(box, "north");
  const options = await screen.findAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    "Northwind LtdRetail",
    "Dunorth Freight",
    "Northern expansionNorthwind Ltd · Proposal",
  ]);
  const headings = within(list())
    .getAllByText(/^(Organizations|Contacts|Deals)$/)
    .map((h) => h.textContent);
  expect(headings).toEqual(["Organizations", "Deals"]);
});

test("the matched part of each name is in bold, whatever its case", async () => {
  const { user, box } = setup();
  await user.type(box, "NORTH");
  const option = await screen.findByRole("option", { name: /Dunorth Freight/ });
  expect(within(option).getByText("north", { selector: "strong" })).toBeInTheDocument();
});

test("arrows and Enter open the record, close the list and clear the box (R-SRCH-4)", async () => {
  const { user, box, router } = setup();
  await user.type(box, "north");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(router.state.location.pathname).toBe("/deals/21");
  expect(box).toHaveValue("");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("clicking a match opens it", async () => {
  const { user, box, router } = setup();
  await user.type(box, "north");
  await user.click(await screen.findByRole("option", { name: /Dunorth Freight/ }));
  expect(router.state.location.pathname).toBe("/organizations/8");
  expect(box).toHaveValue("");
});

test("Esc closes the list, and a second Esc clears the box", async () => {
  const { user, box } = setup();
  await user.type(box, "north");
  await screen.findAllByRole("option");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box).toHaveValue("north");
  await user.keyboard("{Escape}");
  expect(box).toHaveValue("");
});

test("typing again after Esc opens the list again", async () => {
  const { user, box } = setup();
  await user.type(box, "north");
  await screen.findAllByRole("option");
  await user.keyboard("{Escape}");
  await user.type(box, "w");
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
});

test("no matches says so, naming the search (R-SRCH-5)", async () => {
  const { user, box } = setup(() => ({ organizations: [], contacts: [], deals: [] }));
  await user.type(box, "xyz");
  expect(await screen.findByText("No organizations, contacts or deals match 'xyz'")).toBeInTheDocument();
});

test("a failed search says so (R-SRCH-5)", async () => {
  const { user, box } = setup(() => new Response(null, { status: 500 }));
  await user.type(box, "north");
  expect(await screen.findByText("Couldn't search. Try again.")).toBeInTheDocument();
});

test("the first search shows loading rows; later ones keep the previous results", async () => {
  let release: () => void = () => undefined;
  const { user, box } = setup((q) =>
    q === "north"
      ? NORTH
      : new Promise<SearchResults>((resolve) => {
          release = () => resolve({ ...NORTH, organizations: [] });
        }),
  );
  await user.type(box, "no");
  expect(within(list()).getByLabelText("Searching")).toBeInTheDocument();
  await user.type(box, "rth");
  await screen.findByRole("option", { name: /Dunorth Freight/ });
  await user.type(box, "w");
  expect(screen.getByRole("option", { name: /Dunorth Freight/ })).toBeInTheDocument();
  release();
});

test("nothing shows under 2 characters", async () => {
  const { user, box, calls } = setup();
  await user.type(box, "n");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(calls).toEqual([]);
});
