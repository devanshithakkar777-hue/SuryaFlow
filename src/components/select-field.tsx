import { Label } from "@/components/ui/label";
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
export function SelectField({ id, name, label, options, placeholder, hint, errors, className, ...select }: Props) {
  const fieldId = id ?? name;
  const described = [hint && `${fieldId}-hint`, errors && `${fieldId}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      {/* React resets forms after an action. The key makes the submitted choice stick. */}
      <select
        key={String(select.defaultValue ?? "")}
        id={fieldId}
        name={name}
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
      {errors && (
        <p id={`${fieldId}-error`} className="text-xs text-destructive">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
