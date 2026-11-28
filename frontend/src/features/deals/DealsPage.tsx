import { createColumnHelper } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMeta } from "../../api/meta";
import { useDeals, useDeleteDeal } from "../../api/queries";
import type { Deal } from "../../api/types";
import { ConfirmDelete, dealDeleteText } from "../../components/ConfirmDelete";
import { DataTable } from "../../components/DataTable";
import { DateText, LatePill, LoadingPanel, Money, StagePill, ErrorPanel } from "../../components/Display";
import { PageHeader } from "../../components/PageHeader";
import { toastError } from "../../lib/forms";
import { DealForm } from "./DealForm";

const column = createColumnHelper<Deal>();

export function DealsPage() {
  const { data, isLoading, error } = useDeals();
  const meta = useMeta();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const remove = useDeleteDeal();
  const stageRank = useMemo(() => Object.fromEntries(meta.stages.map((s, i) => [s.key, i])), [meta]);

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        cell: (info) => <Link to={`/deals/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      column.accessor("stage", {
        header: "Stage",
        sortingFn: (a, b) => (stageRank[a.original.stage] ?? 0) - (stageRank[b.original.stage] ?? 0),
        cell: (info) => <StagePill stage={info.getValue()} />,
      }),
      column.accessor("value_cents", {
        header: "Value",
        cell: (info) => <Money cents={info.getValue()} />,
      }),
      column.accessor("probability", {
        header: "Probability",
        cell: (info) => <span className="mono">{info.getValue()}%</span>,
      }),
      column.accessor((d) => d.close_date ?? "", {
        id: "close_date",
        header: "Close date",
        // Deals with no close date go last, in either direction.
        sortingFn: (a, b) => (a.original.close_date ?? "9999").localeCompare(b.original.close_date ?? "9999"),
        sortUndefined: "last",
        cell: (info) => {
          const d = info.row.original;
          return (
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
              <DateText value={d.close_date} late={d.is_late} />
              {d.is_late && <LatePill />}
            </span>
          );
        },
      }),
      column.accessor((d) => d.organization_name ?? "", {
        id: "organization",
        header: "Organization",
        cell: (info) => {
          const d = info.row.original;
          return d.organization_id ? (
            <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
          ) : (
            <span className="muted">—</span>
          );
        },
      }),
      column.accessor((d) => d.contact_name ?? "", {
        id: "contact",
        header: "Main contact",
        cell: (info) => {
          const d = info.row.original;
          return d.contact_id ? (
            <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
          ) : (
            <span className="muted">—</span>
          );
        },
      }),
    ],
    [stageRank],
  );

  return (
    <>
      <PageHeader title="Deals" subtitle="Every potential sale, with its stage, value and close date" />
      {error ? (
        <ErrorPanel error={error} />
      ) : isLoading || !data ? (
        <LoadingPanel rows={10} />
      ) : (
        <DataTable
          data={data}
          columns={columns}
          searchValues={(d) => [d.name, d.organization_name, d.contact_name]}
          searchLabel="Search deals"
          noun="deals"
          addLabel="Add deal"
          onAdd={() => setEditing("new")}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(d) => d.name}
          numericColumns={["value_cents", "probability"]}
          initialSort={[{ id: "close_date", desc: false }]}
        />
      )}
      {editing && (
        <DealForm
          open
          onOpenChange={() => setEditing(null)}
          deal={editing === "new" ? undefined : editing}
          onSaved={() => undefined}
        />
      )}
      {deleting && (
        <ConfirmDelete
          open
          onOpenChange={() => setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          consequence={dealDeleteText(deleting)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success("Deal deleted");
              setDeleting(null);
            } catch (error) {
              toastError(error, "Couldn't delete the deal.");
            }
          }}
        />
      )}
    </>
  );
}
