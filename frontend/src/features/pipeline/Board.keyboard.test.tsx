import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { deal } from "../../test/fixtures";
import { type ApiCall, mockApi, renderWithApp } from "../../test/render";
import { keys } from "../../api/queries";
import type { Deal } from "../../api/types";
import { Board } from "./Board";
import { PipelinePage } from "./PipelinePage";

// jsdom has no layout, so give the board one: columns side by side, cards stacked in them.
const COLUMN_WIDTH = 300;
const CARDS_TOP = 100;
const CARD_HEIGHT = 80;

function columnIndex(section: Element) {
  return [...document.querySelectorAll("section[data-stage]")].indexOf(section);
}

function layoutOf(element: Element): DOMRect {
  const section = element.closest("section[data-stage]");
  const dealId = element.getAttribute("data-deal-id");
  if (dealId && !section) {
    // The card lifted under the pointer sits where its card on the board is.
    const onBoard = document.querySelector(`section [data-deal-id="${dealId}"]`);
    return onBoard ? layoutOf(onBoard) : new DOMRect();
  }
  if (!section) return new DOMRect();
  const left = columnIndex(section) * COLUMN_WIDTH;
  if (dealId) {
    const row = [...element.parentElement!.children].indexOf(element);
    return new DOMRect(left + 10, CARDS_TOP + row * CARD_HEIGHT + 10, COLUMN_WIDTH - 40, CARD_HEIGHT - 10);
  }
  if (element === section.lastElementChild) return new DOMRect(left, CARDS_TOP, COLUMN_WIDTH - 20, 600);
  return new DOMRect();
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return layoutOf(this);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const deals = [
  deal({ id: 1, name: "Alpha", stage: "new", position: 0, value_cents: 100_000 }),
  deal({ id: 2, name: "Bravo", stage: "new", position: 1, value_cents: 200_000 }),
  deal({ id: 3, name: "Charlie", stage: "lost", position: 0, value_cents: 300_000, probability: 0 }),
];

const column = (name: string) => screen.getByRole("region", { name: `${name} column` });
const cardNames = (name: string) => [...column(name).querySelectorAll("[data-deal-id] a")].map((a) => a.textContent);
const announcement = () => screen.getByRole("status");

function renderBoard(save: () => unknown = () => []) {
  const calls = mockApi({ "POST /api/deals/:id/move": save, "GET /api/deals": () => deals });
  renderWithApp(
    <>
      <Board deals={deals} onAdd={vi.fn()} onChange={vi.fn()} />
      <Toaster />
    </>,
  );
  return { calls, user: userEvent.setup() };
}

async function pickUp(user: ReturnType<typeof userEvent.setup>, name: string) {
  const card = screen.getByRole("button", { name });
  card.focus();
  await user.keyboard(" ");
  await waitFor(() => expect(card).toHaveAttribute("aria-pressed", "true"));
}

const moves = (calls: ApiCall[]) => calls.filter((call) => call.method === "POST");

test("arrow right moves a card to the next column, and the screen reader hears each step (R-PIPE-7)", async () => {
  const { calls, user } = renderBoard();
  await pickUp(user, "Alpha");
  await user.keyboard("{ArrowRight}");
  await waitFor(() => expect(cardNames("Qualified")).toEqual(["Alpha"]));
  expect(announcement()).toHaveTextContent("Alpha is over Qualified.");
  expect(within(column("Qualified")).getByTestId("column-count")).toHaveTextContent("1");
  await user.keyboard(" ");
  await waitFor(() => expect(announcement()).toHaveTextContent("Alpha dropped in Qualified."));
  await waitFor(() => expect(moves(calls)).toHaveLength(1));
  expect(moves(calls)[0]).toEqual({
    method: "POST",
    path: "/api/deals/1/move",
    body: { stage: "qualified", index: 0 },
  });
});

test("arrow down moves a card down its column (R-PIPE-7)", async () => {
  const { calls, user } = renderBoard();
  await pickUp(user, "Alpha");
  await user.keyboard("{ArrowDown}");
  await waitFor(() => expect(announcement()).toHaveTextContent("Alpha is over New."));
  await user.keyboard(" ");
  await waitFor(() => expect(cardNames("New")).toEqual(["Bravo", "Alpha"]));
  await waitFor(() => expect(moves(calls)).toHaveLength(1));
  expect(moves(calls)[0]!.body).toEqual({ stage: "new", index: 1 });
});

test("there is no column left of New or right of Lost, so the card stays (R-PIPE-7)", async () => {
  const { calls, user } = renderBoard();
  await pickUp(user, "Alpha");
  await user.keyboard("{ArrowLeft}");
  await user.keyboard(" ");
  await waitFor(() => expect(announcement()).toHaveTextContent("Alpha dropped in New."));
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);

  await pickUp(user, "Charlie");
  await user.keyboard("{ArrowRight}");
  await user.keyboard(" ");
  await waitFor(() => expect(announcement()).toHaveTextContent("Charlie dropped in Lost."));
  expect(cardNames("Lost")).toEqual(["Charlie"]);
  expect(moves(calls)).toEqual([]);
});

test("escape cancels a move, and the card goes back where it was (R-PIPE-7)", async () => {
  const { calls, user } = renderBoard();
  await pickUp(user, "Bravo");
  await user.keyboard("{ArrowRight}");
  await waitFor(() => expect(cardNames("Qualified")).toEqual(["Bravo"]));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(announcement()).toHaveTextContent("Moving Bravo was cancelled."));
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  expect(cardNames("Qualified")).toEqual([]);
  expect(moves(calls)).toEqual([]);
});

test("when a keyboard move can't be saved, the card goes back and a message explains why (R-PIPE-4)", async () => {
  const { user } = renderBoard(() => Response.json({ detail: "boom" }, { status: 500 }));
  await pickUp(user, "Alpha");
  await user.keyboard("{ArrowRight}");
  await waitFor(() => expect(cardNames("Qualified")).toEqual(["Alpha"]));
  await user.keyboard(" ");
  expect(await screen.findByText("Couldn't move the deal. Try again.")).toBeInTheDocument();
  expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  expect(cardNames("Qualified")).toEqual([]);
});

test("fresh data from the server waits until the card in the air has landed (R-PIPE-3)", async () => {
  const delta = deal({ id: 4, name: "Delta", stage: "new", position: 2 });
  let onServer: Deal[] = deals;
  mockApi({
    "GET /api/deals": () => onServer,
    "POST /api/deals/:id/move": () => {
      onServer = [{ ...deals[0]!, stage: "qualified", position: 0 }, deals[1]!, deals[2]!, delta];
      return onServer;
    },
  });
  const { client } = renderWithApp(<PipelinePage />);
  const user = userEvent.setup();
  await screen.findByRole("region", { name: "Pipeline board" });
  await pickUp(user, "Alpha");
  await user.keyboard("{ArrowRight}");
  await waitFor(() => expect(cardNames("Qualified")).toEqual(["Alpha"]));

  onServer = [...deals, delta];
  await act(() => client.refetchQueries({ queryKey: keys.deals }));
  expect(cardNames("Qualified")).toEqual(["Alpha"]);
  expect(cardNames("New")).toEqual(["Bravo"]);

  await user.keyboard(" ");
  await waitFor(() => expect(cardNames("New")).toEqual(["Bravo", "Delta"]));
  expect(cardNames("Qualified")).toEqual(["Alpha"]);
});
