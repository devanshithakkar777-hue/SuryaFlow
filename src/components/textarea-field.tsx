import { FieldError, FieldLabel } from "@/components/field-parts";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"textarea"> & { name: string; label: string; hint?: string; errors?: string[] };

/** Labelled multi-line input with its hint and error linked for screen readers. */
export function TextareaField({ id, name, label, hint, errors, required, className, ...textarea }: Props) {
  const fieldId = id ?? name;
  const described = [hint && `${fieldId}-hint`, errors && `${fieldId}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={fieldId} required={required}>
        {label}
      </FieldLabel>
      <textarea
        id={fieldId}
        name={name}
        rows={2}
        aria-required={required}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described || undefined}
        className={cn(
          "w-full rounded-lg border border-input bg-card px-3 py-2 text-base leading-relaxed transition-[border-color,box-shadow] outline-none hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-invalid:border-destructive md:text-sm",
          className,
        )}
        {...textarea}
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
