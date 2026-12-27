"use client";

import { useState } from "react";
import { Disclosure } from "@/components/disclosure";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { idleForm, type FormState } from "@/lib/form-state";
import { formatDate } from "@/lib/format";
import { useFormAction } from "@/lib/use-form-action";
import { toOptions } from "@/modules/applications/labels";
import { recordConsent } from "../actions";
import { CONSENT_DECISION_LABELS, CONSENT_METHOD_LABELS, CONSENT_PURPOSE_LABELS } from "../labels";
import { currentConsent, type CustomerRecords } from "../records";

const TONES = { agreed: "success", refused: "danger", withdrawn: "danger" } as const;

/** What the customer agreed to. It records an answer; it does not stop any other step. */
export function CustomerConsent({
  customerId,
  consents,
  today,
}: {
  customerId: string;
  consents: CustomerRecords["consents"];
  today: string;
}) {
  const [consentId, setConsentId] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useFormAction(async (previous: FormState, form: FormData) => {
    const result = await recordConsent(previous, form);
    if (result.status === "success") setConsentId(crypto.randomUUID());
    return result;
  }, idleForm);
  const values = state.status === "error" ? state.values : undefined;
  return (
    <>
      <ul className="divide-y">
        {currentConsent(consents).map(({ purpose, latest }) => (
          <li key={purpose} className="flex items-start justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p>{CONSENT_PURPOSE_LABELS[purpose]}</p>
              <p className="text-xs text-muted-foreground">
                {latest
                  ? `${CONSENT_METHOD_LABELS[latest.method]}, ${formatDate(latest.decided_on)}. Recorded by ${latest.author}`
                  : "Not asked yet"}
              </p>
            </div>
            {latest && <Badge variant={TONES[latest.decision]}>{CONSENT_DECISION_LABELS[latest.decision]}</Badge>}
          </li>
        ))}
      </ul>
      <div className="border-t">
        <Disclosure label="Record an answer">
          <form action={action} className="space-y-4" noValidate>
            <input type="hidden" name="customerId" value={customerId} />
            <input type="hidden" name="consentId" value={consentId} suppressHydrationWarning />
            <SelectField
              name="purpose"
              label="What it is about"
              options={toOptions(CONSENT_PURPOSE_LABELS)}
              defaultValue={values?.purpose}
              errors={state.fieldErrors?.purpose}
            />
            <SelectField
              name="decision"
              label="What they decided"
              options={toOptions(CONSENT_DECISION_LABELS)}
              defaultValue={values?.decision}
              errors={state.fieldErrors?.decision}
            />
            <SelectField
              name="method"
              label="How they told you"
              options={toOptions(CONSENT_METHOD_LABELS)}
              defaultValue={values?.method}
              errors={state.fieldErrors?.method}
            />
            <FormField
              name="decidedOn"
              label="Day they decided"
              type="date"
              required
              max={today}
              defaultValue={values?.decidedOn ?? today}
              errors={state.fieldErrors?.decidedOn}
            />
            <FormField
              id="consent-note"
              name="note"
              label="Note (optional)"
              hint="For example where the signed form is kept."
              maxLength={500}
              autoComplete="off"
              defaultValue={values?.note}
              errors={state.fieldErrors?.note}
            />
            <FormMessage state={state} />
            <Button type="submit" variant="outline" disabled={pending}>
              {pending ? "Saving…" : "Save answer"}
            </Button>
          </form>
        </Disclosure>
      </div>
    </>
  );
}
