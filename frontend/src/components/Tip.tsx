import type { ReactNode } from "react";

/** A light tooltip for icon buttons, drawn with CSS (see .tip in global.css), so
 * tables with many rows stay fast. The button keeps its own aria-label. It shows above
 * the button, or `below` it where there's no room above, as in the top bar. */
export function Tip({ label, below = false, children }: { label: string; below?: boolean; children: ReactNode }) {
  return (
    <span className={below ? "tip tip-below" : "tip"} data-tip={label}>
      {children}
    </span>
  );
}
