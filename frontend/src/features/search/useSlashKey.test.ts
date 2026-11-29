import { renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSlashKey } from "./useSlashKey";

function setup() {
  const box = document.createElement("input");
  const other = document.createElement("textarea");
  document.body.append(box, other);
  renderHook(() => useSlashKey({ current: box }));
  return { box, other, user: userEvent.setup() };
}

afterEach(() => document.body.replaceChildren());

test("/ anywhere outside a text field puts the cursor in the search box (R-SRCH-1)", async () => {
  const { box, user } = setup();
  await user.keyboard("/");
  expect(box).toHaveFocus();
  expect(box).toHaveValue("");
});

test("/ typed in a text field stays in that field", async () => {
  const { box, other, user } = setup();
  other.focus();
  await user.keyboard("/");
  expect(other).toHaveFocus();
  expect(other).toHaveValue("/");
  expect(box).not.toHaveFocus();
});

test("/ with a modifier key is left alone", async () => {
  const { box, user } = setup();
  await user.keyboard("{Control>}/{/Control}");
  expect(box).not.toHaveFocus();
});
