import { useQuery } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
import { ADMIN_ITEMS, ADMIN_NAV, SIMPLE_PATHS, type AdminNavGroup, type AdminNavItem } from "@/lib/admin/nav"
import { getAttention, updateAdminProfile } from "@/lib/admin/api"
import { ATTENTION_KEY } from "@/lib/admin/query"
import { errorMessage } from "@/lib/api"
import { hasPermission, useAdminAuthStore, type Permissions } from "@/stores/admin-auth"

/** A simple menu shorter than this (Home included) isn't worth having, so the role gets its full one. */
const MIN_SIMPLE = 3

/** Sections the role can open, each with only the items it can open. */
export function useVisibleNav(): AdminNavGroup[] {
  const permissions = useAdminAuthStore((s) => s.permissions)
  return ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => hasPermission(permissions, i.permission)) })).filter(
    (g) => g.items.length > 0,
  )
}

const simpleItems = (permissions: Permissions) =>
  SIMPLE_PATHS.flatMap((path) => ADMIN_ITEMS.filter((i) => i.path === path && hasPermission(permissions, i.permission)))

export type MenuMode = {
  /** The short menu is showing */
  simple: boolean
  /** The short menu's items, in its own order */
  items: AdminNavItem[]
  /** Whether switching makes a difference for this role */
  canSwitch: boolean
  setSimple: (on: boolean) => void
}

/** The short menu or the full one: saved on the staff account, so the phone and the computer match. */
export function useMenuMode(): MenuMode {
  const permissions = useAdminAuthStore((s) => s.permissions)
  const saved = useAdminAuthStore((s) => s.user?.simple_mode ?? true)
  const items = simpleItems(permissions)
  const total = ADMIN_ITEMS.filter((i) => hasPermission(permissions, i.permission)).length
  const canSwitch = items.length >= MIN_SIMPLE && total > items.length

  const setSimple = (on: boolean) => {
    const { setProfile } = useAdminAuthStore.getState()
    setProfile({ simple_mode: on })
    updateAdminProfile({ simple_mode: on }).catch((error) => {
      setProfile({ simple_mode: !on })
      toast.error(errorMessage(error) || "The menu couldn't be changed. Please try again.")
    })
  }

  return { simple: saved && items.length >= MIN_SIMPLE, items, canSwitch, setSimple }
}

/** Counts for the badges, polled every minute (only those the role can see come back). */
export function useAttention() {
  return useQuery({ queryKey: ATTENTION_KEY, queryFn: getAttention, refetchInterval: 60_000 }).data
}
