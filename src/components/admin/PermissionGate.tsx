import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCan } from "@/stores/admin-auth"

/**
 * Shows its children only when the staff member's role has `permission` (null = everyone; Super sees everything).
 * Pages get "You don't have access"; buttons and other small things pass `fallback={null}` to simply disappear.
 */
export function PermissionGate({ permission, children, fallback }: { permission: string | null; children: ReactNode; fallback?: ReactNode }) {
  const allowed = useCan(permission)
  if (allowed) return children
  return fallback === undefined ? <AccessDenied /> : fallback
}

export function AccessDenied() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-primary">
        <Lock className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl">You don't have access</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your role can't open this page. If you need it for your work, ask an admin to add the permission to your role.
      </p>
      <Button size="xl" className="mt-6" asChild>
        <Link to="/admin">Back to the admin</Link>
      </Button>
    </div>
  )
}
