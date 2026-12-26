import { cva, type VariantProps } from "class-variance-authority";
import { ArrowUpRight, Check, CircleAlert, ScanText, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A status in words. Colour is spent only where it helps someone decide what to do:
 * danger = act now, warning = check soon, info = waiting on someone outside, ai = read by AI.
 * Each has its own icon shape, so the colour is never the only signal.
 */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap [&>svg]:size-3 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        neutral:
          "border-border bg-card text-muted-foreground before:mx-0.5 before:size-1.5 before:shrink-0 before:rounded-full before:bg-border-strong before:content-['']",
        danger: "border-transparent bg-destructive-surface text-destructive",
        warning: "border-transparent bg-warning-surface text-warning",
        info: "border-transparent bg-info-surface text-info",
        success: "border-transparent bg-success-surface text-success",
        ai: "border-transparent bg-ai-surface text-ai",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

const ICONS = { danger: TriangleAlert, warning: CircleAlert, info: ArrowUpRight, success: Check, ai: ScanText };

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export function Badge({
  className,
  variant = "neutral",
  children,
  ...props
}: React.ComponentProps<"span"> & { variant?: BadgeVariant }) {
  const Icon = variant === "neutral" ? null : ICONS[variant];
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props}>
      {Icon && <Icon aria-hidden strokeWidth={2.25} />}
      {children}
    </span>
  );
}
