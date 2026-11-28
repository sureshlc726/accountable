import type { ContactStatus, Stage } from "../api/types";

export type StageStyle = {
  /** The stage's brand color: dots, chart marks, funnel bands. */
  color: string;
  /** Background of the board's column header. */
  header: string;
  /** Text on that header. */
  headerText: string;
  /** Secondary text on that header. */
  headerMuted: string;
};

/** Spec §2.5. Only tokens, so every stage looks right in both modes. Typed by Stage, so a
 * stage added on the backend fails the type check until it has a style. Negotiation is
 * solid --inverse: a tint of Midnight reads as gray. */
export const STAGE_STYLES: Record<Stage, StageStyle> = {
  new: {
    color: "var(--info)",
    header: "var(--header-new)",
    headerText: "var(--ink)",
    headerMuted: "var(--header-muted)",
  },
  qualified: {
    color: "var(--secondary)",
    header: "var(--header-qualified)",
    headerText: "var(--ink)",
    headerMuted: "var(--header-muted-warm)",
  },
  proposal: {
    color: "var(--tertiary)",
    header: "var(--header-proposal)",
    headerText: "var(--ink)",
    headerMuted: "var(--header-muted-warm)",
  },
  negotiation: {
    color: "var(--inverse)",
    header: "var(--inverse)",
    headerText: "var(--on-inverse)",
    headerMuted: "var(--on-inverse-muted)",
  },
  won: {
    color: "var(--primary)",
    header: "var(--header-won)",
    headerText: "var(--ink)",
    headerMuted: "var(--header-muted)",
  },
  lost: {
    color: "var(--neutral)",
    header: "var(--header-lost)",
    headerText: "var(--ink)",
    headerMuted: "var(--header-muted)",
  },
};

export const STATUS_STYLES: Record<ContactStatus, { label: string; background: string; color: string }> = {
  lead: { label: "Lead", background: "var(--status-lead)", color: "var(--info-text)" },
  qualified: { label: "Qualified", background: "var(--status-qualified)", color: "var(--secondary-text)" },
  customer: { label: "Customer", background: "var(--status-customer)", color: "var(--primary-text)" },
};
