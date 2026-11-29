import * as Menu from "@radix-ui/react-dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LogOut, type LucideIcon, Monitor, Moon, Sun } from "lucide-react";
import { useMe } from "../api/queries";
import { signOut } from "../auth/signOut";
import { initials } from "../lib/initials";
import { type ThemeChoice, useThemeChoice } from "../lib/theme";
import styles from "./UserMenu.module.css";

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** The round button with the person's initials, and its menu: who they are, the theme and
 * Sign out (R-AUTH-7, R-AUTH-8). The name comes from the backend, never worked out here. */
export function UserMenu() {
  const { data: me } = useMe();
  const [choice, setChoice] = useThemeChoice();
  const queryClient = useQueryClient();
  const name = me?.name ?? "";

  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" className={styles.button} aria-label={name ? `Your account, ${name}` : "Your account"}>
          {initials(name)}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} align="end" sideOffset={8}>
          <div className={styles.who}>
            <span className={styles.name}>{name}</span>
            {me && me.email !== name && <span className={styles.email}>{me.email}</span>}
          </div>
          <Menu.Separator className={styles.divider} />
          <Menu.Label className={styles.label}>Theme</Menu.Label>
          <Menu.RadioGroup value={choice} onValueChange={(value) => setChoice(value as ThemeChoice)}>
            {THEMES.map(({ value, label, icon: Icon }) => (
              <Menu.RadioItem
                key={value}
                value={value}
                className={styles.item}
                // Keeps the menu open, so the change can be seen and undone.
                onSelect={(event) => event.preventDefault()}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
                <Menu.ItemIndicator className={styles.check}>
                  <Check size={16} aria-hidden="true" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className={styles.divider} />
          <Menu.Item className={styles.item} onSelect={() => void signOut(queryClient)}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
