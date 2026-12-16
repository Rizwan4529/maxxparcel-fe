import { Navigate } from "react-router-dom"
import { useVisibleNav } from "@/hooks/admin/use-admin-nav"
import { AccessDenied } from "@/components/admin/PermissionGate"
import { P } from "@/lib/admin/permissions"
import { adminHref } from "@/lib/admin/nav"
import { useCan } from "@/stores/admin-auth"
import DashboardPage from "@/pages/admin/DashboardPage"

/** /admin: the dashboard, or the first section the role can open when it can't see the dashboard. */
export default function AdminHomePage() {
  const canDashboard = useCan(P.dashboard)
  const groups = useVisibleNav()
  if (canDashboard) return <DashboardPage />
  const first = groups[0]?.items[0]
  return first ? <Navigate to={adminHref(first.path)} replace /> : <AccessDenied />
}
