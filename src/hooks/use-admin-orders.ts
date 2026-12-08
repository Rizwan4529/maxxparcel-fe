import { useMemo } from "react"
import { mockOrders } from "@/data/admin"
import { useOrdersStore, type Order } from "@/stores/orders"
import { useAdminStore } from "@/stores/admin"

/** Real orders placed on this device plus mock history, newest first, with admin status changes applied. */
export function useAdminOrders(): Order[] {
  const live = useOrdersStore((s) => s.orders)
  const overrides = useAdminStore((s) => s.orderStatus)
  return useMemo(
    () =>
      [...live, ...mockOrders]
        .map((o) => (overrides[o.id] ? { ...o, status: overrides[o.id] } : o))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [live, overrides],
  )
}
