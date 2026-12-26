import { FieldError, FieldLabel } from "@/components/field-parts";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };
type Props = Omit<React.ComponentProps<"select">, "children"> & {
  name: string;
  label: string;
  options: readonly Option[];
  /** First, empty choice. Leave it out when a value is always required. */
  placeholder?: string;
  hint?: string;
  errors?: string[];
};

export const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-base transition-[border-color,box-shadow] outline-none hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-invalid:border-destructive md:text-sm";

/** Labelled native select with its hint and error linked for screen readers. */
export function SelectField({ id, name, label, options, placeholder, hint, errors, required, className, ...select }: Props) {
  const fieldId = id ?? name;
  const described = [hint && `${fieldId}-hint`, errors && `${fieldId}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={fieldId} required={required}>
        {label}
      </FieldLabel>
      {/* React resets forms after an action. The key makes the submitted choice stick. */}
      <select
        key={String(select.defaultValue ?? "")}
        id={fieldId}
        name={name}
        aria-required={required}
        aria-invalid={errors ? true : undefined}
        aria-describedby={described || undefined}
        className={cn(selectClass, className)}
        {...select}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${fieldId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {errors && <FieldError id={`${fieldId}-error`}>{errors[0]}</FieldError>}
    </div>
  );
}
