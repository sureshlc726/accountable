import { render, screen } from "@testing-library/react";
import {
  activityDeleteText,
  ConfirmDelete,
  contactDeleteText,
  dealDeleteText,
  organizationDeleteText,
} from "./ConfirmDelete";

test("organization: contacts and deals are kept, with counts", () => {
  expect(organizationDeleteText({ contact_count: 4, deal_count: 3 })).toBe(
    "Its 4 contacts and 3 deals will be kept, with no organization.",
  );
  expect(organizationDeleteText({ contact_count: 1, deal_count: 0 })).toBe(
    "Its 1 contact will be kept, with no organization.",
  );
  expect(organizationDeleteText({ contact_count: 0, deal_count: 0 })).toBe("It has no contacts or deals.");
});

test("contact: deals are kept, activities deleted", () => {
  expect(contactDeleteText({ deal_count: 2, activity_count: 5 })).toBe(
    "The 2 deals where they're the main contact will be kept, with no main contact. The 5 activities logged on them will be deleted.",
  );
  expect(contactDeleteText({ deal_count: 0, activity_count: 1 })).toBe("The activity logged on them will be deleted.");
  expect(contactDeleteText({ deal_count: 0, activity_count: 0 })).toBe("Nothing else is linked to them.");
});

test("deal: activities and stage history are deleted", () => {
  expect(dealDeleteText({ activity_count: 3 })).toBe("Its 3 activities and its stage history will be deleted with it.");
  expect(dealDeleteText({ activity_count: 1 })).toBe("Its activity and its stage history will be deleted with it.");
  expect(activityDeleteText()).toBe("Only this activity will be deleted.");
});

test("asks first, with Cancel focused", () => {
  const onConfirm = vi.fn();
  render(
    <ConfirmDelete
      open
      onOpenChange={vi.fn()}
      title="Delete Northwind Ltd?"
      consequence="Its 4 contacts will be kept."
      onConfirm={onConfirm}
    />,
  );
  expect(screen.getByRole("alertdialog", { name: "Delete Northwind Ltd?" })).toBeInTheDocument();
  expect(screen.getByText("Its 4 contacts will be kept.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(onConfirm).not.toHaveBeenCalled();
});
