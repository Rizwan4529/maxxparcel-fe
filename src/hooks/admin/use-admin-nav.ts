import { useQuery } from "@tanstack/react-query"
import { ADMIN_NAV, type AdminNavGroup } from "@/lib/admin/nav"
import { getAttention } from "@/lib/admin/api"
import { hasPermission, useAdminAuthStore } from "@/stores/admin-auth"

/** Sections the role can open, each with only the items it can open. */
export function useVisibleNav(): AdminNavGroup[] {
  const permissions = useAdminAuthStore((s) => s.permissions)
  return ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => hasPermission(permissions, i.permission)) })).filter(
    (g) => g.items.length > 0,
  )
}

/** Counts for the badges, polled every minute (only those the role can see come back). */
export function useAttention() {
  return useQuery({ queryKey: ["admin", "attention"], queryFn: getAttention, refetchInterval: 60_000 }).data
}
