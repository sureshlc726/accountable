import { Command } from "cmdk";
import { Building2, DollarSign, type LucideIcon, Search, Users } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useStage } from "../../api/meta";
import type { DealMatch, SearchResults } from "../../api/types";
import { Skeleton, StageDot } from "../../components/Display";
import styles from "./SearchBox.module.css";
import { useSearch } from "./useSearch";
import { useSlashKey } from "./useSlashKey";

/** The name with the part that matched the search in semibold. */
function Highlighted({ name, q }: { name: string; q: string }) {
  const at = name.toLowerCase().indexOf(q.trim().toLowerCase());
  if (at < 0 || !q.trim()) return <>{name}</>;
  const end = at + q.trim().length;
  return (
    <>
      {name.slice(0, at)}
      <strong>{name.slice(at, end)}</strong>
      {name.slice(end)}
    </>
  );
}

function DealDetail({ deal }: { deal: DealMatch }) {
  const { label } = useStage(deal.stage);
  return (
    <>
      <StageDot stage={deal.stage} size={8} />
      {deal.organization_name ? `${deal.organization_name} · ${label}` : label}
    </>
  );
}

type Match = { key: string; to: string; name: string; detail: ReactNode };

function groupsOf(results: SearchResults): { heading: string; icon: LucideIcon; matches: Match[] }[] {
  return [
    {
      heading: "Organizations",
      icon: Building2,
      matches: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        to: `/organizations/${o.id}`,
        name: o.name,
        detail: o.industry,
      })),
    },
    {
      heading: "Contacts",
      icon: Users,
      matches: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        to: `/contacts/${c.id}`,
        name: c.name,
        detail: c.organization_name,
      })),
    },
    {
      heading: "Deals",
      icon: DollarSign,
      matches: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        to: `/deals/${d.id}`,
        name: d.name,
        detail: <DealDetail deal={d} />,
      })),
    },
  ].filter((group) => group.matches.length > 0);
}

function Results({ results, q, onPick }: { results: SearchResults; q: string; onPick: (to: string) => void }) {
  const groups = groupsOf(results);
  if (groups.length === 0) {
    return <p className={styles.message}>No organizations, contacts or deals match '{q.trim()}'</p>;
  }
  return groups.map(({ heading, icon: Icon, matches }) => (
    <Command.Group key={heading} heading={heading} className={styles.group}>
      {matches.map((match) => (
        <Command.Item key={match.key} value={match.key} className={styles.item} onSelect={() => onPick(match.to)}>
          <Icon size={15} aria-hidden="true" className={styles.icon} />
          <span className={styles.name}>
            <Highlighted name={match.name} q={q} />
          </span>
          {match.detail && <span className={styles.detail}>{match.detail}</span>}
        </Command.Item>
      ))}
    </Command.Group>
  ));
}

/** The search box in the top bar: finds any organization, contact or deal (R-SRCH-1 to 5). */
export function SearchBox() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { active, results, firstLoad, failed } = useSearch(q);
  useSlashKey(input);

  function pick(to: string) {
    navigate(to);
    setQ("");
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (open && q) setOpen(false);
    else setQ("");
  }

  return (
    <Command label="Search" shouldFilter={false} className={styles.root}>
      <div className={styles.box}>
        <Search size={15} aria-hidden="true" className={styles.searchIcon} />
        <Command.Input
          ref={input}
          value={q}
          onValueChange={(value) => {
            setQ(value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder="Search"
          className={styles.input}
        />
        <kbd className={styles.key} aria-hidden="true">
          /
        </kbd>
      </div>
      {open && active && (
        // Keeps the focus in the box while a match is clicked, so the click lands.
        <Command.List className={styles.list} onMouseDown={(event) => event.preventDefault()}>
          {failed ? (
            <p className={styles.message} role="alert">
              Couldn't search. Try again.
            </p>
          ) : firstLoad || !results ? (
            <div className={styles.loading} aria-label="Searching" aria-busy="true">
              <Skeleton height={18} width="70%" />
              <Skeleton height={18} width="55%" />
            </div>
          ) : (
            <Results results={results} q={q} onPick={pick} />
          )}
        </Command.List>
      )}
    </Command>
  );
}
