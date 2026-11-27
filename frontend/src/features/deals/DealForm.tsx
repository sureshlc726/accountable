import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { useMeta } from "../../api/meta";
import { useContacts, useCreateDeal, useOrganizations, useUpdateDeal } from "../../api/queries";
import type { Deal, DealIn, Stage } from "../../api/types";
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
  const startStage: Stage = deal?.stage ?? defaults?.stage ?? "new";
  const probabilityOf = (stage: string) => meta.stages.find((s) => s.key === stage)?.probability ?? 0;
  const isClosed = (stage: string) => !(meta.stages.find((s) => s.key === stage)?.is_open ?? true);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: deal?.name ?? "",
      value: deal ? String(centsToDollars(deal.value_cents)) : "",
      stage: startStage,
      probability: String(deal?.probability ?? probabilityOf(startStage)),
      close_date: deal?.close_date ?? (isClosed(startStage) ? meta.today : ""),
      organization_id: deal?.organization_id ?? defaults?.organization_id ?? null,
      contact_id: deal?.contact_id ?? defaults?.contact_id ?? null,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = deal
        ? await update.mutateAsync({ id: deal.id, body: dealBody(values, dirtyFields) })
        : await create.mutateAsync(dealBody(values) as DealIn);
      toast.success("Deal saved");
      onOpenChange(false);
      if (onSaved) onSaved(saved);
      else if (!deal) navigate(`/deals/${saved.id}`);
    } catch (error) {
      setFormError(showSaveError(error, setError, ["name", "stage", "probability", "close_date", "organization_id", "contact_id"]));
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
        <input id="deal-name" className="input" autoFocus aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="fields-row">
        <Field label="Value (US$)" htmlFor="deal-value" error={errors.value?.message}>
          <input id="deal-value" className="input mono" inputMode="decimal" aria-invalid={!!errors.value} {...register("value")} />
        </Field>
        <Field label="Stage" htmlFor="deal-stage">
          <select
            id="deal-stage"
            className="input"
            {...register("stage", {
              onChange: (event) => {
                const stage = event.target.value as Stage;
                // A new stage brings its usual probability; Won or Lost brings today's date (R-REC-2, R-REC-3).
                setValue("probability", String(probabilityOf(stage)), { shouldDirty: true, shouldValidate: true });
                if (isClosed(stage)) setValue("close_date", meta.today, { shouldDirty: true });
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
          <input id="deal-probability" className="input mono" inputMode="numeric" aria-invalid={!!errors.probability} {...register("probability")} />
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
            <Combobox id="deal-contact" value={field.value} onChange={field.onChange} options={contactOptions} placeholder="Search contacts" noneLabel="No main contact" />
          )}
        />
      </Field>
    </FormDialog>
  );
}
