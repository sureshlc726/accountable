import { Moon, Sun } from "lucide-react";
import { setMode, useMode } from "../lib/theme";
import { Tip } from "./Tip";
import styles from "./ThemeToggle.module.css";

/** R-MODE-2: the top bar's round button that switches between light and dark mode. */
export function ThemeToggle() {
  const mode = useMode();
  const next = mode === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;
  const [Icon, iconName] = mode === "dark" ? [Sun, "sun"] : [Moon, "moon"];
  return (
    <Tip label={label} below>
      <button type="button" className={`icon-btn ${styles.toggle}`} aria-label={label} onClick={() => setMode(next)}>
        <Icon size={18} aria-hidden="true" data-testid={`${iconName}-icon`} />
      </button>
    </Tip>
  );
}
