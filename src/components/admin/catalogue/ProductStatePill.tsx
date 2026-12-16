import type { ProductState } from "@/lib/admin/catalogue"
import { cn } from "@/lib/utils"

const TONES: Record<ProductState, { pill: string; dot: string }> = {
  "For sale": { pill: "bg-success/12 text-success-ink", dot: "bg-success" },
  "Out of stock": { pill: "bg-error/10 text-error", dot: "bg-error" },
  "In auction": { pill: "bg-primary/10 text-primary", dot: "bg-primary" },
  Sold: { pill: "bg-info/10 text-info-ink", dot: "bg-info" },
  "On hold": { pill: "bg-warning/12 text-warning-ink", dot: "bg-warning" },
  Returned: { pill: "bg-warning/12 text-warning-ink", dot: "bg-warning" },
  Hidden: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
}

export function ProductStatePill({ state }: { state: ProductState }) {
  const tone = TONES[state] ?? TONES.Hidden
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone.pill)}>
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden />
      {state}
    </span>
  )
}
