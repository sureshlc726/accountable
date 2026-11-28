import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox, type Option } from "./Combobox";

const ORGANIZATIONS: Option[] = [
  { value: 1, label: "Northwind Ltd", hint: "Retail" },
  { value: 2, label: "Contoso", hint: null },
  { value: 3, label: "Fabrikam", hint: "Manufacturing" },
];

function renderPicker(value: number | null = null) {
  const onChange = vi.fn();
  render(
    <>
      <label htmlFor="organization">Organization</label>
      <Combobox
        id="organization"
        value={value}
        options={ORGANIZATIONS}
        onChange={onChange}
        placeholder="Search organizations"
        noneLabel="No organization"
      />
    </>,
  );
  return { onChange, user: userEvent.setup(), trigger: screen.getByRole("button", { name: "Organization" }) };
}

test("shows the chosen option", () => {
  renderPicker(3);
  expect(screen.getByRole("button", { name: "Organization" })).toHaveTextContent("Fabrikam");
});

test("with nothing chosen it shows the none label", () => {
  const { trigger } = renderPicker();
  expect(trigger).toHaveTextContent("No organization");
});

test("opens a searchable list with a none choice and every option with its hint", async () => {
  const { user, trigger } = renderPicker();
  await user.click(trigger);
  expect(screen.getByPlaceholderText("Search organizations")).toHaveFocus();
  const choices = screen.getAllByRole("option").map((option) => option.textContent?.trim());
  expect(choices).toEqual(["No organization", "Northwind Ltd Retail", "Contoso", "Fabrikam Manufacturing"]);
});

test("typing narrows the list, including by hint, and says when nothing matches", async () => {
  const { user, trigger } = renderPicker();
  await user.click(trigger);
  await user.type(screen.getByPlaceholderText("Search organizations"), "manufact");
  await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
  expect(screen.getByRole("option")).toHaveTextContent("Fabrikam");
  await user.clear(screen.getByPlaceholderText("Search organizations"));
  await user.type(screen.getByPlaceholderText("Search organizations"), "zzz");
  expect(await screen.findByText("No matches")).toBeInTheDocument();
});

test("choosing an option reports it and closes the list", async () => {
  const { onChange, user, trigger } = renderPicker();
  await user.click(trigger);
  await user.click(screen.getByRole("option", { name: /Contoso/ }));
  expect(onChange).toHaveBeenCalledWith(2);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
});

test("choosing the none option clears the choice", async () => {
  const { onChange, user, trigger } = renderPicker(1);
  await user.click(trigger);
  await user.click(screen.getByRole("option", { name: "No organization" }));
  expect(onChange).toHaveBeenCalledWith(null);
});
