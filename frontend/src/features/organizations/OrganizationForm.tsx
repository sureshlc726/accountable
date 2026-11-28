import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateOrganization, useOrganizations, useUpdateOrganization } from "../../api/queries";
import type { Organization } from "../../api/types";
import { Field, FormDialog } from "../../components/FormDialog";
import { blankToNull, changedOnly, showSaveError } from "../../lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function OrganizationForm({
  open,
  onOpenChange,
  organization,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  onSaved?: (saved: Organization) => void;
}) {
  const create = useCreateOrganization();
  const update = useUpdateOrganization();
  const { data: all = [] } = useOrganizations();
  const industries = [...new Set(all.map((o) => o.industry).filter((i): i is string => !!i))].sort();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = {
      name: values.name.trim(),
      website: blankToNull(values.website),
      industry: blankToNull(values.industry),
      notes: blankToNull(values.notes),
    };
    try {
      const saved = organization
        ? await update.mutateAsync({ id: organization.id, body: changedOnly(body, dirtyFields) })
        : await create.mutateAsync(body);
      toast.success("Organization saved");
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      setFormError(showSaveError(error, setError, Object.keys(body)));
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
      submitLabel="Save organization"
      submitting={create.isPending || update.isPending}
      formError={formError}
      onSubmit={onSubmit}
    >
      <Field label="Name" htmlFor="org-name" error={errors.name?.message}>
        <input id="org-name" className="input" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="fields-row">
        <Field label="Industry" htmlFor="org-industry">
          <input id="org-industry" className="input" list="org-industries" {...register("industry")} />
          <datalist id="org-industries">
            {industries.map((industry) => (
              <option key={industry} value={industry} />
            ))}
          </datalist>
        </Field>
        <Field label="Website" htmlFor="org-website">
          <input id="org-website" className="input" placeholder="www.example.com" {...register("website")} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="org-notes">
        <textarea id="org-notes" className="input" {...register("notes")} />
      </Field>
    </FormDialog>
  );
}
