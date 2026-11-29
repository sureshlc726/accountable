import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import { useDeal, useDealTimeline, useDeleteDeal } from "../../api/queries";
import { ConfirmDelete, dealDeleteText } from "../../components/ConfirmDelete";
import { AddedBy, DateText, ErrorPanel, LatePill, LoadingPanel, Money, StagePill } from "../../components/Display";
import { NotFound } from "../../components/NotFound";
import { Details, RecordHeader, recordStyles as styles } from "../../components/RecordLayout";
import { Timeline } from "../../components/Timeline";
import { toastError } from "../../lib/forms";
import { DealForm } from "./DealForm";

export function DealPage() {
  const id = Number(useParams().id);
  const { data: deal, error, isLoading } = useDeal(id);
  const { data: timeline } = useDealTimeline(id);
  const navigate = useNavigate();
  const remove = useDeleteDeal();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);

  if (error instanceof ApiError && error.status === 404) return <NotFound what="Deal" />;
  if (error) return <ErrorPanel error={error} />;
  if (isLoading || !deal) return <LoadingPanel />;

  return (
    <>
      <RecordHeader
        section="Deals"
        sectionTo="/deals"
        title={deal.name}
        pills={
          <>
            <StagePill stage={deal.stage} />
            {deal.is_late && <LatePill />}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => setDialog("edit")}>
              <Pencil size={15} aria-hidden="true" /> Edit
            </button>
            <button type="button" className="btn" onClick={() => setDialog("delete")}>
              <Trash2 size={15} aria-hidden="true" /> Delete
            </button>
          </>
        }
      />
      <div className={styles.grid}>
        <section className="panel">
          <h2>Details</h2>
          <Details
            items={[
              ["Stage", <StagePill stage={deal.stage} />],
              ["Value", <Money cents={deal.value_cents} />],
              ["Probability", <span className="mono">{deal.probability}%</span>],
              ["Expected revenue", <Money cents={Math.round((deal.value_cents * deal.probability) / 100)} />],
              [
                "Close date",
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                  <DateText value={deal.close_date} late={deal.is_late} />
                  {deal.is_late && <LatePill />}
                </span>,
              ],
              [
                "Organization",
                deal.organization_id ? (
                  <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                ) : null,
              ],
              [
                "Main contact",
                deal.contact_id ? <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link> : null,
              ],
            ]}
          />
          <AddedBy record={deal} />
        </section>
        {timeline ? <Timeline entries={timeline} target={{ deal_id: deal.id }} /> : <LoadingPanel />}
      </div>
      {dialog === "edit" && (
        <DealForm open onOpenChange={() => setDialog(null)} deal={deal} onSaved={() => undefined} />
      )}
      {dialog === "delete" && (
        <ConfirmDelete
          open
          onOpenChange={() => setDialog(null)}
          title={`Delete ${deal.name}?`}
          consequence={dealDeleteText(deal)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deal.id);
              toast.success("Deal deleted");
              navigate("/deals");
            } catch (e) {
              toastError(e, "Couldn't delete the deal.");
            }
          }}
        />
      )}
    </>
  );
}
