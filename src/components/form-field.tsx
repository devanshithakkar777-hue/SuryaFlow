import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = React.ComponentProps<typeof Input> & {
  /** Set when the same field appears in two forms on one page. Defaults to the name. */
  id?: string;
  name: string;
  label: string;
  hint?: string;
  errors?: string[];
};

/** Labelled input with its hint and error linked for screen readers. */
export function FormField({ id, name, label, hint, errors, ...input }: Props) {
  const fieldId = id ?? name;
  const described = [hint && `${fieldId}-hint`, errors && `${fieldId}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input
        id={fieldId}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described || undefined}
        {...input}
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {errors && (
        <p id={`${fieldId}-error`} className="text-xs text-destructive">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
