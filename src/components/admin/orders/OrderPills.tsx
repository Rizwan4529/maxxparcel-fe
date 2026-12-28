import { orderStatusText, type OrderContents, type OrderStatus, type PaymentState, type RequestStatus } from "@/lib/admin/orders"
import { cn } from "@/lib/utils"

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"

const STATUS_TONES: Record<OrderStatus, { pill: string; dot: string }> = {
  Pending: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
  Processing: { pill: "bg-info/10 text-info-ink", dot: "bg-info" },
  Shipped: { pill: "bg-primary/10 text-primary", dot: "bg-primary" },
  Delivered: { pill: "bg-success/12 text-success-ink", dot: "bg-success" },
  Cancelled: { pill: "bg-error/10 text-error", dot: "bg-error" },
  Returned: { pill: "bg-warning/12 text-warning-ink", dot: "bg-warning" },
}

/** The order status in plain words; service orders say "In progress" / "Completed" (the label comes from the server). */
export function OrderStatusPill({ status, label, className }: { status: OrderStatus; label?: string; className?: string }) {
  const tone = STATUS_TONES[status] ?? STATUS_TONES.Pending
  return (
    <span className={cn(pill, tone.pill, className)}>
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden />
      {orderStatusText(status, label)}
    </span>
  )
}

const PAYMENT_TONES: Record<PaymentState, string> = {
  Unpaid: "text-warning-ink",
  Paid: "text-success-ink",
  "Partly refunded": "text-info-ink",
  Refunded: "text-muted-foreground",
}

export function PaymentText({ state }: { state: PaymentState }) {
  return <span className={cn("text-xs font-semibold whitespace-nowrap", PAYMENT_TONES[state])}>{state}</span>
}

const CONTENT_TONES: Record<OrderContents, string> = {
  Physical: "border-border text-foreground/80",
  Services: "border-brand-accent/30 text-brand-accent-ink",
  Mixed: "border-primary/30 text-primary",
}

export function ContentsTag({ contents }: { contents: OrderContents }) {
  return <span className={cn("inline-flex rounded-md border px-1.5 py-px text-[11px] font-semibold whitespace-nowrap", CONTENT_TONES[contents])}>{contents}</span>
}

const REQUEST_TONES: Record<RequestStatus, string> = {
  Pending: "bg-warning/12 text-warning-ink",
  Approved: "bg-info/10 text-info-ink",
  Refunded: "bg-success/12 text-success-ink",
  Rejected: "bg-error/10 text-error",
  Closed: "bg-muted text-muted-foreground",
}

export function RequestStatusPill({ status, overdue }: { status: RequestStatus; overdue?: boolean }) {
  if (overdue) return <span className={cn(pill, "bg-error/10 text-error")}>Return overdue</span>
  return <span className={cn(pill, REQUEST_TONES[status])}>{status === "Approved" ? "Approved · awaiting return" : status}</span>
}
