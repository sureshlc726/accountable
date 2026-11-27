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

/** Spec §2.5. Typed by Stage, so a stage added on the backend fails the type check
 * until it has a style. Negotiation is solid Midnight: a tint of Midnight reads as gray. */
export const STAGE_STYLES: Record<Stage, StageStyle> = {
  new: { color: "#118AB2", header: "rgba(17, 138, 178, 0.22)", headerText: "#073B4C", headerMuted: "#3d5f69" },
  qualified: { color: "#FFC145", header: "rgba(255, 193, 69, 0.22)", headerText: "#073B4C", headerMuted: "#4f6a73" },
  proposal: { color: "#F78C6B", header: "rgba(247, 140, 107, 0.22)", headerText: "#073B4C", headerMuted: "#4f6a73" },
  negotiation: { color: "#073B4C", header: "#073B4C", headerText: "#FFFFFF", headerMuted: "#CDD8DB" },
  won: { color: "#06D6A0", header: "rgba(6, 214, 160, 0.22)", headerText: "#073B4C", headerMuted: "#3d5f69" },
  lost: { color: "#8AA1A8", header: "rgba(138, 161, 168, 0.28)", headerText: "#073B4C", headerMuted: "#3d5f69" },
};

export const STATUS_STYLES: Record<ContactStatus, { label: string; background: string; color: string }> = {
  lead: { label: "Lead", background: "rgba(17, 138, 178, 0.14)", color: "#0B6683" },
  qualified: { label: "Qualified", background: "rgba(255, 193, 69, 0.24)", color: "#8A5C00" },
  customer: { label: "Customer", background: "rgba(6, 214, 160, 0.18)", color: "#037A5B" },
};
