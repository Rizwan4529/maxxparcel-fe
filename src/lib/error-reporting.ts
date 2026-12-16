import type { RouteObject } from "react-router-dom"
import { installGlobalHandlers, setRoutePatterns, setUserGetter } from "@/lib/logger"
import { useAdminAuthStore } from "@/stores/admin-auth"
import { useAuthStore } from "@/stores/auth"

/** Every route pattern in the router ("/admin/orders/:orderId"), so error reports group by page. */
function patterns(routes: RouteObject[], parent = ""): string[] {
  return routes.flatMap((route) => {
    const own = route.index ? parent || "/" : route.path ? (route.path.startsWith("/") ? route.path : `${parent.replace(/\/$/, "")}/${route.path}`) : parent
    return [...(route.path || route.index ? [own] : []), ...patterns(route.children ?? [], own)]
  })
}

/** Turns on website error reporting: window errors, unhandled rejections and API failures (src/lib/logger.ts). */
export function startErrorReporting(routes: RouteObject[]) {
  setRoutePatterns(patterns(routes).filter((p) => p !== "*" && !p.endsWith("/*")))
  setUserGetter(() => {
    // In the admin, the staff member; on the store, the customer (id and type only, never the email)
    const onAdmin = window.location.pathname.startsWith("/admin")
    const staff = useAdminAuthStore.getState().user
    const customer = useAuthStore.getState().user
    if (onAdmin && staff) return { id: staff.id, type: "employee" }
    return customer ? { id: customer.id, type: customer.type } : null
  })
  installGlobalHandlers()
}
