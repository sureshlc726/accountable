import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateContact, useOrganizations, useUpdateContact } from "../../api/queries";
import type { Contact, ContactStatus } from "../../api/types";
import { Combobox } from "../../components/Combobox";
import { Field, FormDialog } from "../../components/FormDialog";
import { blankToNull, changedOnly, showSaveError } from "../../lib/forms";
import { STATUS_STYLES } from "../../lib/stageStyles";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  status: z.enum(["lead", "qualified", "customer"]),
  email: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address, such as name@example.com"),
  ]),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.number().nullable(),
});
type Values = z.infer<typeof schema>;
type ContactDefaults = { organization_id?: number; status?: ContactStatus };

/** The contact being edited, else a new contact from the defaults (a lead unless a status is given). */
function startingValues(contact: Contact | undefined, defaults: ContactDefaults): Values {
  return {
    name: contact?.name ?? "",
    status: contact?.status ?? defaults.status ?? "lead",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: contact?.organization_id ?? defaults.organization_id ?? null,
  };
}

/** The request body: trimmed, with blank optional fields saved as empty. */
function contactBody(values: Values) {
  return {
    name: values.name.trim(),
    status: values.status,
    email: blankToNull(values.email),
    phone: blankToNull(values.phone),
    job_title: blankToNull(values.job_title),
    organization_id: values.organization_id,
  };
}

export function ContactForm({
  open,
  onOpenChange,
  contact,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  defaults?: ContactDefaults;
}) {
  const create = useCreateContact();
  const update = useUpdateContact();
  const { data: orgs = [] } = useOrganizations();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(contact, defaults ?? {}),
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = contactBody(values);
    try {
      if (contact) await update.mutateAsync({ id: contact.id, body: changedOnly(body, dirtyFields) });
      else await create.mutateAsync(body);
      toast.success("Contact saved");
      onOpenChange(false);
    } catch (error) {
      setFormError(showSaveError(error, setError, Object.keys(body)));
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
      submitLabel="Save contact"
      submitting={create.isPending || update.isPending}
      formError={formError}
      onSubmit={onSubmit}
    >
      <Field label="Name" htmlFor="contact-name" error={errors.name?.message}>
        <input id="contact-name" className="input" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="fields-row">
        <Field label="Status" htmlFor="contact-status">
          <select id="contact-status" className="input" {...register("status")}>
            {(Object.keys(STATUS_STYLES) as ContactStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_STYLES[status].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Job title" htmlFor="contact-job">
          <input id="contact-job" className="input" {...register("job_title")} />
        </Field>
      </div>
      <div className="fields-row">
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input
            id="contact-email"
            type="email"
            className="input"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
        </Field>
        <Field label="Phone" htmlFor="contact-phone">
          <input id="contact-phone" className="input" {...register("phone")} />
        </Field>
      </div>
      <Field label="Organization" htmlFor="contact-org" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="contact-org"
              value={field.value}
              onChange={field.onChange}
              options={orgs.map((o) => ({ value: o.id, label: o.name }))}
              placeholder="Search organizations"
              noneLabel="No organization"
            />
          )}
        />
      </Field>
    </FormDialog>
  );
}
