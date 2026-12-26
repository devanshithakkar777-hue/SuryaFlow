import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = React.ComponentProps<typeof Input> & {
  name: string;
  label: string;
  hint?: string;
  errors?: string[];
};

/** Labelled input with its hint and error linked for screen readers. */
export function FormField({ name, label, hint, errors, ...input }: Props) {
  const described = [hint && `${name}-hint`, errors && `${name}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described || undefined}
        {...input}
      />
      {hint && (
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {errors && (
        <p id={`${name}-error`} className="text-xs text-destructive">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
