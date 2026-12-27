import { Input } from "@/components/ui/input";
import { FieldError, FieldLabel } from "@/components/field-parts";

type Props = React.ComponentProps<typeof Input> & {
  /** Set when the same field appears in two forms on one page. Defaults to the name. */
  id?: string;
  name: string;
  label: string;
  hint?: string;
  errors?: string[];
};

/** Labelled input with its hint and error linked for screen readers. */
export function FormField({ id, name, label, hint, errors, required, ...input }: Props) {
  const fieldId = id ?? name;
  const described = [hint && `${fieldId}-hint`, errors && `${fieldId}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={fieldId} required={required}>
        {label}
      </FieldLabel>
      <Input
        id={fieldId}
        name={name}
        aria-required={required}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described || undefined}
        {...input}
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {errors && <FieldError id={`${fieldId}-error`}>{errors[0]}</FieldError>}
    </div>
  );
}
