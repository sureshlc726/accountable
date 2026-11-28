import type { Stage, StageMeta } from "../api/types";

/** R-REC-4: open, with a close date before today. No close date is never late. */
export function isLate(
  stage: Stage,
  closeDate: string | null | undefined,
  today: string,
  stages: StageMeta[],
): boolean {
  const isOpen = stages.find((s) => s.key === stage)?.is_open ?? false;
  return isOpen && !!closeDate && closeDate < today;
}
