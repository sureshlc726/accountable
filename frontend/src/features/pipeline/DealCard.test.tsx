import { screen } from "@testing-library/react";
import { deal } from "../../test/fixtures";
import { renderWithApp } from "../../test/render";
import { DealCard } from "./DealCard";

const card = () => document.querySelector("[data-deal-id]") as HTMLElement;

test("shows the name, organization, short value, probability, date and initials", () => {
  renderWithApp(
    <DealCard
      deal={deal({
        name: "Fleet telematics",
        organization_name: "Halvorsen Freight",
        value_cents: 12_400_000,
        probability: 50,
        close_date: "2026-12-18",
        contact_name: "Emma Hughes",
      })}
    />,
  );
  expect(screen.getByRole("link", { name: "Fleet telematics" })).toHaveAttribute("href", "/deals/1");
  expect(screen.getByText("Halvorsen Freight")).toBeInTheDocument();
  expect(screen.getByText("US$124K")).toBeInTheDocument();
  expect(screen.getByText("50%")).toBeInTheDocument();
  expect(screen.getByText("18 Dec")).toBeInTheDocument();
  expect(screen.getByText("EH")).toBeInTheDocument();
});

test("a late card is tinted, with a Late label and its date in Raspberry (R-PIPE-8)", () => {
  renderWithApp(<DealCard deal={deal({ is_late: true, close_date: "2026-11-14" })} />);
  expect(card().className).toMatch(/late/);
  expect(card()).toHaveAttribute("data-late", "true");
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText("14 Nov").className).toMatch(/lateDate/);
});

test("a deal that isn't late, a won deal, and a deal with no date have no late look", () => {
  for (const d of [
    deal({ is_late: false }),
    deal({ stage: "won", is_late: false, close_date: "2026-01-01" }),
    deal({ close_date: null }),
  ]) {
    const { unmount } = renderWithApp(<DealCard deal={d} />);
    expect(card().className).not.toMatch(/late/);
    expect(screen.queryByText("Late")).toBeNull();
    unmount();
  }
});

test("shows the main contact's initials, and none without a main contact", () => {
  const { unmount } = renderWithApp(<DealCard deal={deal({ contact_name: "Ana María de la Cruz" })} />);
  expect(screen.getByText("AC")).toBeInTheDocument();
  unmount();
  renderWithApp(<DealCard deal={deal({ contact_name: null })} />);
  expect(screen.queryByText("AC")).toBeNull();
});
