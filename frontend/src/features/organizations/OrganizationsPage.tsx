import { createColumnHelper } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDeleteOrganization, useOrganizations } from "../../api/queries";
import type { Organization } from "../../api/types";
import { ConfirmDelete, organizationDeleteText } from "../../components/ConfirmDelete";
import { DataTable } from "../../components/DataTable";
import { LoadingPanel, Money, ErrorPanel } from "../../components/Display";
import { PageHeader } from "../../components/PageHeader";
import { toastError } from "../../lib/forms";
import { OrganizationForm } from "./OrganizationForm";

const column = createColumnHelper<Organization>();

export function OrganizationsPage() {
  const { data, isLoading, error } = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const remove = useDeleteOrganization();

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        sortingFn: "alphanumeric",
        cell: (info) => <Link to={`/organizations/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      column.accessor((o) => o.industry ?? "", { id: "industry", header: "Industry" }),
      column.accessor((o) => o.website ?? "", {
        id: "website",
        header: "Website",
        cell: (info) => <span className="muted">{info.getValue()}</span>,
      }),
      column.accessor("contact_count", {
        header: "Contacts",
        cell: (info) => <span className="mono">{info.getValue()}</span>,
      }),
      column.accessor("open_deal_count", {
        header: "Open deals",
        cell: (info) => <span className="mono">{info.getValue()}</span>,
      }),
      column.accessor("open_value_cents", {
        header: "Open value",
        cell: (info) => <Money cents={info.getValue()} />,
      }),
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies we do business with" />
      {error ? (
        <ErrorPanel error={error} />
      ) : isLoading || !data ? (
        <LoadingPanel rows={10} />
      ) : (
        <DataTable
          data={data}
          columns={columns}
          searchValues={(o) => [o.name, o.industry, o.website]}
          searchLabel="Search organizations"
          noun="organizations"
          addLabel="Add organization"
          onAdd={() => setEditing("new")}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(o) => o.name}
          numericColumns={["contact_count", "open_deal_count", "open_value_cents"]}
          initialSort={[{ id: "name", desc: false }]}
        />
      )}
      {editing && (
        <OrganizationForm
          open
          onOpenChange={() => setEditing(null)}
          organization={editing === "new" ? undefined : editing}
        />
      )}
      {deleting && (
        <ConfirmDelete
          open
          onOpenChange={() => setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          consequence={organizationDeleteText(deleting)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success("Organization deleted");
              setDeleting(null);
            } catch (error) {
              toastError(error, "Couldn't delete the organization.");
            }
          }}
        />
      )}
    </>
  );
}
