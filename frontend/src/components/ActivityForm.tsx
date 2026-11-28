import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Mail, Phone } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useMeta } from "../api/meta";
import { useCreateActivity, useUpdateActivity } from "../api/queries";
import type { Activity, ActivityType } from "../api/types";
import { changedOnly, showSaveError } from "../lib/forms";
import { Field, FormDialog } from "./FormDialog";
import styles from "./Timeline.module.css";

export const ACTIVITY_TYPES: { value: ActivityType; label: string; icon: typeof FileText }[] = [
  { value: "note", label: "Note", icon: FileText },
  { value: "call", label: "Call", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
];

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().trim().min(1, "Describe what happened"),
  occurred_on: z.string().min(1, "Enter the date"),
  follow_up_on: z.string(),
});
type Values = z.infer<typeof schema>;

function TypeToggle({
  value,
  onChange,
  name,
}: {
  value: ActivityType;
  onChange: (type: ActivityType) => void;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label="Type" className={styles.types}>
      {ACTIVITY_TYPES.map(({ value: type, label, icon: Icon }) => (
        <button
          key={type}
          type="button"
          role="radio"
          aria-checked={value === type}
          name={name}
          className={styles.type}
          onClick={() => onChange(type)}
        >
          <Icon size={14} aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  );
}

/** Logs an activity on a contact or a deal, inline at the top of its timeline. */
export function ActivityForm({ target }: { target: { contact_id: number } | { deal_id: number } }) {
  const meta = useMeta();
  const create = useCreateActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { type: "note", description: "", occurred_on: meta.today, follow_up_on: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await create.mutateAsync({
        ...target,
        type: values.type,
        description: values.description.trim(),
        occurred_on: values.occurred_on,
        follow_up_on: values.follow_up_on || null,
        done: false,
      });
      toast.success("Activity logged");
      reset({ type: values.type, description: "", occurred_on: meta.today, follow_up_on: "" });
    } catch (error) {
      setFormError(showSaveError(error, setError, ["description", "occurred_on", "follow_up_on"]));
    }
  });

  return (
    <form className={styles.log} onSubmit={onSubmit} noValidate aria-label="Log activity">
      <Controller
        control={control}
        name="type"
        render={({ field }) => <TypeToggle value={field.value} onChange={field.onChange} name="log-type" />}
      />
      {formError && (
        <div role="alert" className="field-error">
          {formError}
        </div>
      )}
      <Field label="What happened" htmlFor="log-description" error={errors.description?.message}>
        <textarea
          id="log-description"
          className="input"
          rows={2}
          aria-invalid={!!errors.description}
          {...register("description")}
        />
      </Field>
      <div className={styles.logRow}>
        <div className="field">
          <label htmlFor="log-date">Date</label>
          <input id="log-date" type="date" className="input" {...register("occurred_on")} />
        </div>
        <div className="field">
          <label htmlFor="log-follow-up">Follow-up date (optional)</label>
          <input id="log-follow-up" type="date" className="input" {...register("follow_up_on")} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={create.isPending}>
          {create.isPending ? "Saving…" : "Log activity"}
        </button>
      </div>
    </form>
  );
}

/** Edits an activity: its type, description, dates and done flag. Not the record it's on. */
export function ActivityEditDialog({
  activity,
  onOpenChange,
}: {
  activity: Activity;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: activity.type,
      description: activity.description,
      occurred_on: activity.occurred_on,
      follow_up_on: activity.follow_up_on ?? "",
    },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = {
      type: values.type,
      description: values.description.trim(),
      occurred_on: values.occurred_on,
      follow_up_on: values.follow_up_on || null,
    };
    try {
      await update.mutateAsync({ id: activity.id, body: changedOnly(body, dirtyFields) });
      toast.success("Activity saved");
      onOpenChange(false);
    } catch (error) {
      setFormError(showSaveError(error, setError, Object.keys(body)));
    }
  });
  return (
    <FormDialog
      open
      onOpenChange={onOpenChange}
      title="Edit activity"
      submitLabel="Save activity"
      submitting={update.isPending}
      formError={formError}
      onSubmit={onSubmit}
    >
      <Controller
        control={control}
        name="type"
        render={({ field }) => <TypeToggle value={field.value} onChange={(t) => field.onChange(t)} name="edit-type" />}
      />
      <Field label="What happened" htmlFor="edit-description" error={errors.description?.message}>
        <textarea
          id="edit-description"
          className="input"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
      </Field>
      <div className="fields-row">
        <Field label="Date" htmlFor="edit-date" error={errors.occurred_on?.message}>
          <input id="edit-date" type="date" className="input" {...register("occurred_on")} />
        </Field>
        <Field label="Follow-up date" htmlFor="edit-follow-up">
          <input id="edit-follow-up" type="date" className="input" {...register("follow_up_on")} />
        </Field>
      </div>
    </FormDialog>
  );
}
