import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { useMeta } from "../../api/meta";
import { useContacts, useCreateDeal, useOrganizations, useUpdateDeal } from "../../api/queries";
import type { Deal, DealIn, Meta, Stage, StageMeta } from "../../api/types";
import { Combobox } from "../../components/Combobox";
import { Field, FormDialog } from "../../components/FormDialog";
import { showSaveError } from "../../lib/forms";
import { centsToDollars, dollarsToCents } from "../../lib/money";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  value: z
    .string()
    .trim()
    .min(1, "Enter a value")
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, "")), "Enter a value of 0 or more, in US dollars"),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  probability: z
    .string()
    .trim()
    .min(1, "Enter a probability")
    .refine((v) => /^\d+$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100"),
  close_date: z.string(),
  organization_id: z.number().nullable(),
  contact_id: z.number().nullable(),
});
type Values = z.infer<typeof schema>;
export type DealDefaults = { stage?: Stage; organization_id?: number; contact_id?: number };

/** Builds the request body. For an edit, only the fields the user changed are sent, so a
 * probability set by hand is never overwritten by accident (R-REC-2). */
export function dealBody(values: Values, dirty?: Partial<Record<keyof Values, unknown>>): Partial<DealIn> {
  const full: DealIn = {
    name: values.name.trim(),
    stage: values.stage,
    value_cents: dollarsToCents(Number(values.value.replace(/,/g, ""))),
    probability: Number(values.probability),
    close_date: values.close_date || null,
    organization_id: values.organization_id,
    contact_id: values.contact_id,
  };
  if (!dirty) return full;
  const map: Record<keyof DealIn, keyof Values> = {
    name: "name",
    stage: "stage",
    value_cents: "value",
    probability: "probability",
    close_date: "close_date",
    organization_id: "organization_id",
    contact_id: "contact_id",
  };
  const changed: Partial<DealIn> = {};
  for (const key of Object.keys(map) as (keyof DealIn)[]) {
    if (dirty[map[key]]) (changed as Record<string, unknown>)[key] = full[key];
  }
  return changed;
}

const stageMeta = (stages: StageMeta[], stage: string) => stages.find((s) => s.key === stage);
const probabilityOf = (stages: StageMeta[], stage: string) => stageMeta(stages, stage)?.probability ?? 0;
const isClosed = (stages: StageMeta[], stage: string) => !(stageMeta(stages, stage)?.is_open ?? true);
/** Won and Lost start with today's date as the close date (R-REC-3). */
const closeDateFor = (meta: Meta, stage: string) => (isClosed(meta.stages, stage) ? meta.today : "");

/** A new deal starts at the given stage (New by default), with that stage's probability (R-REC-2). */
function newDealValues(meta: Meta, defaults: DealDefaults): Values {
  const stage = defaults.stage ?? "new";
  return {
    name: "",
    value: "",
    stage,
    probability: String(probabilityOf(meta.stages, stage)),
    close_date: closeDateFor(meta, stage),
    organization_id: defaults.organization_id ?? null,
    contact_id: defaults.contact_id ?? null,
  };
}

function editedDealValues(meta: Meta, deal: Deal, defaults: DealDefaults): Values {
  return {
    name: deal.name,
    value: String(centsToDollars(deal.value_cents)),
    stage: deal.stage,
    probability: String(deal.probability),
    close_date: deal.close_date ?? closeDateFor(meta, deal.stage),
    organization_id: deal.organization_id ?? defaults.organization_id ?? null,
    contact_id: deal.contact_id ?? defaults.contact_id ?? null,
  };
}

const SERVER_CHECKED_FIELDS = ["name", "stage", "probability", "close_date", "organization_id", "contact_id"];

export function DealForm({
  open,
  onOpenChange,
  deal,
  defaults,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  defaults?: DealDefaults;
  onSaved?: (deal: Deal) => void;
}) {
  const meta = useMeta();
  const navigate = useNavigate();
  const create = useCreateDeal();
  const update = useUpdateDeal();
  const { data: orgs = [] } = useOrganizations();
  const { data: people = [] } = useContacts();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: deal ? editedDealValues(meta, deal, defaults ?? {}) : newDealValues(meta, defaults ?? {}),
  });

  const save = (values: Values) =>
    deal
      ? update.mutateAsync({ id: deal.id, body: dealBody(values, dirtyFields) })
      : create.mutateAsync(dealBody(values) as DealIn);
  // After saving, the caller decides where to go; a new deal otherwise opens its own page.
  const afterSave = (saved: Deal) => {
    if (onSaved) onSaved(saved);
    else if (!deal) navigate(`/deals/${saved.id}`);
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save(values);
      toast.success("Deal saved");
      onOpenChange(false);
      afterSave(saved);
    } catch (error) {
      setFormError(showSaveError(error, setError, SERVER_CHECKED_FIELDS));
    }
  });

  const contactOptions = people.map((c) => ({ value: c.id, label: c.name, hint: c.organization_name }));

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? "Edit deal" : "Add deal"}
      submitLabel="Save deal"
      submitting={create.isPending || update.isPending}
      formError={formError}
      onSubmit={onSubmit}
    >
      <Field label="Name" htmlFor="deal-name" error={errors.name?.message}>
        <input id="deal-name" className="input" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="fields-row">
        <Field label="Value (US$)" htmlFor="deal-value" error={errors.value?.message}>
          <input
            id="deal-value"
            className="input mono"
            inputMode="decimal"
            aria-invalid={!!errors.value}
            {...register("value")}
          />
        </Field>
        <Field label="Stage" htmlFor="deal-stage">
          <select
            id="deal-stage"
            className="input"
            {...register("stage", {
              onChange: (event) => {
                const stage = event.target.value as Stage;
                // A new stage brings its usual probability; Won or Lost brings today's date (R-REC-2, R-REC-3).
                setValue("probability", String(probabilityOf(meta.stages, stage)), {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                if (isClosed(meta.stages, stage)) setValue("close_date", meta.today, { shouldDirty: true });
              },
            })}
          >
            {meta.stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="fields-row">
        <Field label="Probability of close (%)" htmlFor="deal-probability" error={errors.probability?.message}>
          <input
            id="deal-probability"
            className="input mono"
            inputMode="numeric"
            aria-invalid={!!errors.probability}
            {...register("probability")}
          />
        </Field>
        <Field label="Close date" htmlFor="deal-close" hint="Expected, or actual once won or lost">
          <input id="deal-close" type="date" className="input" {...register("close_date")} />
        </Field>
      </div>
      <Field label="Organization" htmlFor="deal-org" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="deal-org"
              value={field.value}
              onChange={field.onChange}
              options={orgs.map((o) => ({ value: o.id, label: o.name }))}
              placeholder="Search organizations"
              noneLabel="No organization"
            />
          )}
        />
      </Field>
      <Field label="Main contact" htmlFor="deal-contact" error={errors.contact_id?.message}>
        <Controller
          control={control}
          name="contact_id"
          render={({ field }) => (
            <Combobox
              id="deal-contact"
              value={field.value}
              onChange={field.onChange}
              options={contactOptions}
              placeholder="Search contacts"
              noneLabel="No main contact"
            />
          )}
        />
      </Field>
    </FormDialog>
  );
}
