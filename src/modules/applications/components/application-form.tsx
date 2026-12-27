"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { createApplication, updateApplication } from "../actions";
import { FINANCING_LABELS, toOptions } from "../labels";

type Option = { value: string; label: string };
type Props = {
  /** The customer for a new application, or the application being edited. */
  target: { customerId: string } | { applicationId: string };
  initial: Record<string, string>;
  utilities: Option[];
  owners: Option[];
};

export function ApplicationForm({ target, initial, utilities, owners }: Props) {
  const editing = "applicationId" in target;
  const [state, action, pending] = useActionState(editing ? updateApplication : createApplication, idleForm);
  const [[idName, id]] = Object.entries(target);
  const field = (name: string) => ({
    name,
    defaultValue: state.values?.[name] ?? initial[name],
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="max-w-3xl space-y-8" noValidate>
      <UnsavedChanges />
      <input type="hidden" name={idName} value={id} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 w-full border-b pb-2 text-[0.9375rem] font-semibold">Electricity connection</legend>
        <SelectField {...field("utilityCode")} label="DISCOM" placeholder="Choose" options={utilities} />
        <FormField
          {...field("consumerNumber")}
          label="Consumer number"
          hint="Copy it from the latest electricity bill."
          autoComplete="off"
        />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 w-full border-b pb-2 text-[0.9375rem] font-semibold">Site</legend>
        <div className="sm:col-span-2">
          <TextareaField {...field("siteAddress")} label="Address" />
        </div>
        <FormField {...field("siteCity")} label="Town or city" autoComplete="off" />
        <FormField {...field("sitePincode")} label="PIN code" inputMode="numeric" autoComplete="off" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 w-full border-b pb-2 text-[0.9375rem] font-semibold">System and responsibility</legend>
        <FormField {...field("capacityKwp")} label="System size (kWp)" inputMode="decimal" autoComplete="off" />
        <SelectField {...field("financing")} label="Paid for by" options={toOptions(FINANCING_LABELS)} />
        <SelectField
          {...field("ownerId")}
          label="Looked after by"
          hint="The office member who keeps this application moving."
          placeholder="Choose"
          options={owners}
        />
        <FormField
          {...field("portalApplicationNo")}
          label="National Portal application number (optional)"
          hint="Never enter portal passwords or OTPs."
          autoComplete="off"
        />
      </fieldset>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2 border-t pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Create application"}
        </Button>
        <Button asChild variant="ghost">
          <Link href={editing ? `/applications/${id}` : `/customers/${id}`}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
