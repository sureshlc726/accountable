import type { ReactNode } from "react";

/** A light tooltip for icon buttons, drawn with CSS (see .tip in global.css), so
 * tables with many rows stay fast. The button keeps its own aria-label. */
export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tip" data-tip={label}>
      {children}
    </span>
  );
}
