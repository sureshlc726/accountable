import { createColumnHelper } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { useContacts, useDeleteContact } from "../../api/queries";
import type { Contact, ContactStatus } from "../../api/types";
import { ConfirmDelete, contactDeleteText } from "../../components/ConfirmDelete";
import { DataTable } from "../../components/DataTable";
import { LoadingPanel, StatusPill, ErrorPanel } from "../../components/Display";
import { PageHeader } from "../../components/PageHeader";
import { toastError } from "../../lib/forms";
import { STATUS_STYLES } from "../../lib/stageStyles";
import { ContactForm } from "./ContactForm";
import styles from "./ContactsPage.module.css";

const column = createColumnHelper<Contact>();
const STATUSES = Object.keys(STATUS_STYLES) as ContactStatus[];

/** Status filter chips: All, Lead, Qualified, Customer (R-TBL-4). They work with search. */
export function filterByStatus(contacts: Contact[], status: ContactStatus | null): Contact[] {
  return status ? contacts.filter((c) => c.status === status) : contacts;
}

export function ContactsPage() {
  const { data, isLoading, error } = useContacts();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get("status");
  const status = STATUSES.includes(statusParam as ContactStatus) ? (statusParam as ContactStatus) : null;
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const remove = useDeleteContact();

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        cell: (info) => <Link to={`/contacts/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      column.accessor("status", {
        header: "Status",
        sortingFn: (a, b) => STATUSES.indexOf(a.original.status) - STATUSES.indexOf(b.original.status),
        cell: (info) => <StatusPill status={info.getValue()} />,
      }),
      column.accessor((c) => c.organization_name ?? "", {
        id: "organization",
        header: "Organization",
        cell: (info) => {
          const c = info.row.original;
          return c.organization_id ? (
            <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
          ) : (
            <span className="muted">—</span>
          );
        },
      }),
      column.accessor((c) => c.job_title ?? "", { id: "job_title", header: "Job title" }),
      column.accessor((c) => c.email ?? "", {
        id: "email",
        header: "Email",
        cell: (info) => <span className="muted">{info.getValue()}</span>,
      }),
      column.accessor((c) => c.phone ?? "", {
        id: "phone",
        header: "Phone",
        cell: (info) => <span className="mono muted">{info.getValue()}</span>,
      }),
    ],
    [],
  );

  const chips = (
    <div role="group" aria-label="Filter by status" className={styles.chips}>
      {[null, ...STATUSES].map((value) => {
        const label = value ? STATUS_STYLES[value].label : "All";
        const count = value ? (data ?? []).filter((c) => c.status === value).length : (data ?? []).length;
        return (
          <button
            key={label}
            type="button"
            className={styles.chip}
            aria-pressed={status === value}
            onClick={() => setParams(value ? { status: value } : {}, { replace: true })}
          >
            {label} <span className="mono">{count}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader title="Contacts" subtitle="Leads, qualified contacts and customers" />
      {error ? (
        <ErrorPanel error={error} />
      ) : isLoading || !data ? (
        <LoadingPanel rows={10} />
      ) : (
        <DataTable
          data={filterByStatus(data, status)}
          columns={columns}
          searchValues={(c) => [c.name, c.email, c.phone, c.job_title, c.organization_name]}
          searchLabel="Search contacts"
          noun="contacts"
          addLabel="Add contact"
          onAdd={() => setEditing("new")}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(c) => c.name}
          initialSort={[{ id: "name", desc: false }]}
          toolbarExtra={chips}
          filterKey={status ?? "all"}
        />
      )}
      {editing && (
        <ContactForm
          open
          onOpenChange={() => setEditing(null)}
          contact={editing === "new" ? undefined : editing}
          defaults={{ status: status ?? undefined }}
        />
      )}
      {deleting && (
        <ConfirmDelete
          open
          onOpenChange={() => setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          consequence={contactDeleteText(deleting)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success("Contact deleted");
              setDeleting(null);
            } catch (error) {
              toastError(error, "Couldn't delete the contact.");
            }
          }}
        />
      )}
    </>
  );
}
