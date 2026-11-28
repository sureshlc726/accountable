import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useRef } from "react";
import { plural } from "./Display";
import styles from "./Dialog.module.css";

// What happens to the linked records (spec §1.3), in plain words with counts.

export function organizationDeleteText(org: { contact_count: number; deal_count: number }): string {
  if (org.contact_count === 0 && org.deal_count === 0) return "It has no contacts or deals.";
  const parts = [
    org.contact_count && plural(org.contact_count, "contact"),
    org.deal_count && plural(org.deal_count, "deal"),
  ].filter(Boolean);
  return `Its ${parts.join(" and ")} will be kept, with no organization.`;
}

export function contactDeleteText(contact: { deal_count: number; activity_count: number }): string {
  const sentences: string[] = [];
  if (contact.deal_count > 0) {
    sentences.push(
      `The ${plural(contact.deal_count, "deal")} where they're the main contact will be kept, with no main contact.`,
    );
  }
  if (contact.activity_count > 0) {
    sentences.push(
      `${contact.activity_count === 1 ? "The activity" : `The ${contact.activity_count} activities`} logged on them will be deleted.`,
    );
  }
  return sentences.length ? sentences.join(" ") : "Nothing else is linked to them.";
}

export function dealDeleteText(deal: { activity_count: number }): string {
  if (deal.activity_count === 0) return "Its stage history will be deleted with it.";
  const activities = deal.activity_count === 1 ? "Its activity" : `Its ${deal.activity_count} activities`;
  return `${activities} and its stage history will be deleted with it.`;
}

export function activityDeleteText(): string {
  return "Only this activity will be deleted.";
}

export function ConfirmDelete({
  open,
  onOpenChange,
  title,
  consequence,
  onConfirm,
  busy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  consequence: string;
  onConfirm: () => void;
  busy?: boolean;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content
          className={styles.content}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancel.current?.focus();
          }}
        >
          <AlertDialog.Title className={styles.title}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={styles.description}>{consequence}</AlertDialog.Description>
          <div className={styles.footer}>
            <AlertDialog.Cancel ref={cancel} className="btn">
              Cancel
            </AlertDialog.Cancel>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
              {busy ? "Deleting…" : "Delete"}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
