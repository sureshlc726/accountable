import { screen } from "@testing-library/react";
import { mockApi, renderWithApp } from "../test/render";
import {
  AddedBy,
  DateText,
  ErrorPanel,
  LatePill,
  LoadingPanel,
  Money,
  plural,
  StageDot,
  StagePill,
  StatusPill,
} from "./Display";

beforeEach(() => {
  mockApi({});
});

test("money is shown in full or short, always with its currency", () => {
  renderWithApp(
    <>
      <Money cents={4_850_000} />
      <Money cents={4_850_000} short />
    </>,
  );
  expect(screen.getByText("US$48,500")).toBeInTheDocument();
  expect(screen.getByText("US$48.5K")).toBeInTheDocument();
});

test("dates are shown in full or short, and a missing date as a dash", () => {
  renderWithApp(
    <>
      <DateText value="2026-11-27" />
      <DateText value="2026-11-30" short />
      <DateText value={null} />
    </>,
  );
  expect(screen.getByText("27 Nov 2026")).toBeInTheDocument();
  expect(screen.getByText("30 Nov")).toBeInTheDocument();
  expect(screen.getByText("—")).toBeInTheDocument();
});

test("a late close date is shown in Raspberry (R-TBL-6)", () => {
  renderWithApp(<DateText value="2026-11-20" late />);
  expect(screen.getByText("20 Nov 2026")).toHaveStyle({ color: "var(--alert-text)" });
});

test("a stage pill shows the stage's label from meta (R-PIPE-1)", () => {
  renderWithApp(
    <>
      <StagePill stage="negotiation" />
      <StageDot stage="won" />
    </>,
  );
  expect(screen.getByText("Negotiation")).toBeInTheDocument();
});

test("a status pill shows the contact's status in words", () => {
  renderWithApp(
    <>
      <StatusPill status="lead" />
      <StatusPill status="customer" />
    </>,
  );
  expect(screen.getByText("Lead")).toBeInTheDocument();
  expect(screen.getByText("Customer")).toBeInTheDocument();
});

test("a late pill says Late unless told otherwise (R-REC-4)", () => {
  renderWithApp(
    <>
      <LatePill />
      <LatePill label="3 late" />
    </>,
  );
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText("3 late")).toBeInTheDocument();
});

test("a loading panel tells assistive technology it's busy", () => {
  renderWithApp(<LoadingPanel rows={3} />);
  expect(screen.getByLabelText("Loading")).toHaveAttribute("aria-busy", "true");
});

test("an error panel explains why the page couldn't load (R-Q-4)", () => {
  renderWithApp(<ErrorPanel error={new Error("Couldn't load deals. Try again.")} />);
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("Couldn't load this page");
  expect(alert).toHaveTextContent("Couldn't load deals. Try again.");
});

test("counts use the singular for one and the plural otherwise", () => {
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(0, "deal")).toBe("0 deals");
  expect(plural(3, "activity", "activities")).toBe("3 activities");
});

// Midday UTC, so the local date is the same in any time zone the tests run in.
const ADDED = "2026-11-03T12:00:00Z";
const CHANGED = "2026-11-20T12:00:00Z";

test("who added a record and who last changed it, with the dates (R-AUTH-9)", () => {
  renderWithApp(
    <AddedBy
      record={{
        created_at: ADDED,
        created_by_name: "Ana Ruiz",
        updated_at: CHANGED,
        updated_by_name: "Ben Ode",
      }}
    />,
  );
  expect(
    screen.getByText("Added by Ana Ruiz on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026"),
  ).toBeInTheDocument();
});

test("only who added it, when nobody has changed it since", () => {
  renderWithApp(
    <AddedBy
      record={{ created_at: ADDED, created_by_name: "Ana Ruiz", updated_at: ADDED, updated_by_name: "Ana Ruiz" }}
    />,
  );
  expect(screen.getByText("Added by Ana Ruiz on 3 Nov 2026")).toBeInTheDocument();
});

test("no name for a record made before anyone was recorded", () => {
  renderWithApp(
    <AddedBy record={{ created_at: ADDED, created_by_name: null, updated_at: CHANGED, updated_by_name: null }} />,
  );
  expect(screen.getByText("Added on 3 Nov 2026 · Last changed on 20 Nov 2026")).toBeInTheDocument();
});
