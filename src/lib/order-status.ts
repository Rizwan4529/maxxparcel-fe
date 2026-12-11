import type { OrderStatus } from "@/stores/orders"

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Awaiting payment", className: "bg-warning/15 text-warning-ink" },
  processing: { label: "Processing", className: "bg-info/12 text-info-ink" },
  shipped: { label: "Shipped", className: "bg-primary/12 text-primary" },
  delivered: { label: "Delivered", className: "bg-success/12 text-success-ink" },
  "in-progress": { label: "In progress", className: "bg-warning/15 text-warning-ink" },
  completed: { label: "Completed", className: "bg-success/12 text-success-ink" },
  cancelled: { label: "Cancelled", className: "bg-muted text-muted-foreground" },
  returned: { label: "Returned", className: "bg-muted text-muted-foreground" },
}

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_META) as OrderStatus[]
export const orderStatusLabel = (s: OrderStatus) => ORDER_STATUS_META[s].label
