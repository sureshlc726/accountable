import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import styles from "./Combobox.module.css";

export type Option = { value: number; label: string; hint?: string | null };

/** A searchable picker for an organization or a contact, with a "none" choice. */
export function Combobox({
  id,
  value,
  options,
  onChange,
  placeholder,
  noneLabel,
  invalid,
}: {
  id: string;
  value: number | null | undefined;
  options: Option[];
  onChange: (value: number | null) => void;
  placeholder: string;
  noneLabel: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  const choose = (next: number | null) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" id={id} className={styles.trigger} aria-invalid={invalid || undefined} aria-haspopup="listbox">
          <span className={selected ? undefined : styles.placeholder}>{selected ? selected.label : noneLabel}</span>
          <ChevronsUpDown size={15} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.content} align="start" sideOffset={6}>
          <Command label={placeholder}>
            <Command.Input className={styles.search} placeholder={placeholder} autoFocus />
            <Command.List className={styles.list}>
              <Command.Empty className={styles.empty}>No matches</Command.Empty>
              <Command.Item className={styles.item} value={`__none ${noneLabel}`} onSelect={() => choose(null)}>
                <span className={styles.placeholder}>{noneLabel}</span>
                {value == null && <Check size={15} aria-hidden="true" />}
              </Command.Item>
              {options.map((option) => (
                <Command.Item
                  key={option.value}
                  className={styles.item}
                  value={`${option.label} ${option.hint ?? ""} #${option.value}`}
                  onSelect={() => choose(option.value)}
                >
                  <span>
                    {option.label} {option.hint && <span className={styles.hintText}>{option.hint}</span>}
                  </span>
                  {option.value === value && <Check size={15} aria-hidden="true" />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
