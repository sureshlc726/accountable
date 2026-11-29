import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import { useMeta } from "../../api/meta";
import { useDeleteOrganization, useOrganization } from "../../api/queries";
import { ConfirmDelete, organizationDeleteText } from "../../components/ConfirmDelete";
import {
  AddedBy,
  DateText,
  ErrorPanel,
  LatePill,
  LoadingPanel,
  Money,
  StagePill,
  StatusPill,
} from "../../components/Display";
import { NotFound } from "../../components/NotFound";
import { Details, RecordHeader, recordStyles as styles } from "../../components/RecordLayout";
import { toastError } from "../../lib/forms";
import { isLate } from "../../lib/late";
import { ContactForm } from "../contacts/ContactForm";
import { DealForm } from "../deals/DealForm";
import { OrganizationForm } from "./OrganizationForm";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const { data: org, error, isLoading } = useOrganization(id);
  const meta = useMeta();
  const navigate = useNavigate();
  const remove = useDeleteOrganization();
  const [dialog, setDialog] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);

  if (error instanceof ApiError && error.status === 404) return <NotFound what="Organization" />;
  if (error) return <ErrorPanel error={error} />;
  if (isLoading || !org) return <LoadingPanel />;

  return (
    <>
      <RecordHeader
        section="Organizations"
        sectionTo="/organizations"
        title={org.name}
        pills={
          org.industry && (
            <span className="pill" style={{ background: "var(--panel)" }}>
              {org.industry}
            </span>
          )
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
              ["Website", org.website],
              ["Industry", org.industry],
              ["Open deals", <span className="mono">{org.open_deal_count}</span>],
              ["Open value", <Money cents={org.open_value_cents} />],
              ["Notes", org.notes],
            ]}
          />
          <AddedBy record={org} />
        </section>
        <div className={styles.stack}>
          <section className="panel" aria-label="Contacts">
            <div className={styles.sectionHead}>
              <h2>Contacts</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setDialog("contact")}>
                <Plus size={15} aria-hidden="true" /> Add contact
              </button>
            </div>
            {org.contacts.length === 0 ? (
              <p className={styles.empty}>No contacts yet</p>
            ) : (
              <ul className={styles.list}>
                {org.contacts.map((c) => (
                  <li key={c.id}>
                    <div>
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <div className={styles.sub}>{c.job_title ?? c.email}</div>
                    </div>
                    <StatusPill status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel" aria-label="Deals">
            <div className={styles.sectionHead}>
              <h2>Deals</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setDialog("deal")}>
                <Plus size={15} aria-hidden="true" /> Add deal
              </button>
            </div>
            {org.deals.length === 0 ? (
              <p className={styles.empty}>No deals yet</p>
            ) : (
              <ul className={styles.list}>
                {org.deals.map((d) => {
                  const late = isLate(d.stage, d.close_date, meta.today, meta.stages);
                  return (
                    <li key={d.id}>
                      <div>
                        <Link to={`/deals/${d.id}`}>{d.name}</Link>
                        <div className={styles.sub}>
                          <Money cents={d.value_cents} /> &nbsp;·&nbsp; <DateText value={d.close_date} late={late} />{" "}
                          {late && <LatePill />}
                        </div>
                      </div>
                      <StagePill stage={d.stage} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
      {dialog === "edit" && <OrganizationForm open onOpenChange={() => setDialog(null)} organization={org} />}
      {dialog === "contact" && (
        <ContactForm open onOpenChange={() => setDialog(null)} defaults={{ organization_id: org.id }} />
      )}
      {dialog === "deal" && (
        <DealForm open onOpenChange={() => setDialog(null)} defaults={{ organization_id: org.id }} />
      )}
      {dialog === "delete" && (
        <ConfirmDelete
          open
          onOpenChange={() => setDialog(null)}
          title={`Delete ${org.name}?`}
          consequence={organizationDeleteText(org)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(org.id);
              toast.success("Organization deleted");
              navigate("/organizations");
            } catch (e) {
              toastError(e, "Couldn't delete the organization.");
            }
          }}
        />
      )}
    </>
  );
}
