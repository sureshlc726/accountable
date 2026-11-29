import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import { useMeta } from "../../api/meta";
import { useContact, useContactTimeline, useDeleteContact } from "../../api/queries";
import { ConfirmDelete, contactDeleteText } from "../../components/ConfirmDelete";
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
import { Timeline } from "../../components/Timeline";
import { toastError } from "../../lib/forms";
import { isLate } from "../../lib/late";
import { DealForm } from "../deals/DealForm";
import { ContactForm } from "./ContactForm";

export function ContactPage() {
  const id = Number(useParams().id);
  const { data: contact, error, isLoading } = useContact(id);
  const { data: timeline } = useContactTimeline(id);
  const meta = useMeta();
  const navigate = useNavigate();
  const remove = useDeleteContact();
  const [dialog, setDialog] = useState<"edit" | "delete" | "deal" | null>(null);

  if (error instanceof ApiError && error.status === 404) return <NotFound what="Contact" />;
  if (error) return <ErrorPanel error={error} />;
  if (isLoading || !contact) return <LoadingPanel />;

  return (
    <>
      <RecordHeader
        section="Contacts"
        sectionTo="/contacts"
        title={contact.name}
        pills={<StatusPill status={contact.status} />}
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
        <div className={styles.stack}>
          <section className="panel">
            <h2>Details</h2>
            <Details
              items={[
                [
                  "Organization",
                  contact.organization_id ? (
                    <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                  ) : null,
                ],
                ["Job title", contact.job_title],
                ["Email", contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null],
                ["Phone", contact.phone && <span className="mono">{contact.phone}</span>],
              ]}
            />
            <AddedBy record={contact} />
          </section>
          <section className="panel" aria-label="Deals">
            <div className={styles.sectionHead}>
              <h2>Deals as main contact</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setDialog("deal")}>
                <Plus size={15} aria-hidden="true" /> Add deal
              </button>
            </div>
            {contact.deals.length === 0 ? (
              <p className={styles.empty}>No deals yet</p>
            ) : (
              <ul className={styles.list}>
                {contact.deals.map((d) => {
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
        {timeline ? <Timeline entries={timeline} target={{ contact_id: contact.id }} showDeal /> : <LoadingPanel />}
      </div>
      {dialog === "edit" && <ContactForm open onOpenChange={() => setDialog(null)} contact={contact} />}
      {dialog === "deal" && (
        <DealForm
          open
          onOpenChange={() => setDialog(null)}
          defaults={{ contact_id: contact.id, organization_id: contact.organization_id ?? undefined }}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDelete
          open
          onOpenChange={() => setDialog(null)}
          title={`Delete ${contact.name}?`}
          consequence={contactDeleteText(contact)}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(contact.id);
              toast.success("Contact deleted");
              navigate("/contacts");
            } catch (e) {
              toastError(e, "Couldn't delete the contact.");
            }
          }}
        />
      )}
    </>
  );
}
