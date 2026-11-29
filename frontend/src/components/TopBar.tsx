import { Building2, DollarSign, Kanban, LayoutDashboard, Plus, Users } from "lucide-react";
import { Link, NavLink } from "react-router";
import { SearchBox } from "../features/search/SearchBox";
import styles from "./TopBar.module.css";
import { UserMenu } from "./UserMenu";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: DollarSign },
  { to: "/pipeline", label: "Pipeline", icon: Kanban },
];

export function TopBar({ onAddDeal }: { onAddDeal: () => void }) {
  return (
    <header className={styles.bar}>
      <Link to="/" className={styles.word} aria-label="Accountable, dashboard">
        <b>Accountable</b>
        <i>Your customers and sales, in one place</i>
      </Link>
      <nav className={styles.nav} aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <span className={styles.spacer} />
      <div className={styles.actions}>
        <SearchBox />
        <button type="button" className="btn btn-primary" onClick={onAddDeal}>
          <Plus size={16} aria-hidden="true" />
          Add deal
        </button>
        <UserMenu />
      </div>
    </header>
  );
}
