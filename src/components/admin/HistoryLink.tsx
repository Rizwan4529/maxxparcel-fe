import { Link } from "react-router-dom"
import { History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { historyHref } from "@/lib/admin/audit"
import { P } from "@/lib/admin/permissions"
import { useCan } from "@/stores/admin-auth"

/** "History": the Activity log narrowed to one order, product or customer (only for roles that can read the log). */
export function HistoryLink({ type, id, className }: { type: string; id: number | string; className?: string }) {
  const can = useCan(P.readAudit)
  if (!can) return null
  return (
    <Button variant="outline" size="xl" className={className} asChild>
      <Link to={historyHref(type, id)}>
        <History data-icon="inline-start" /> History
      </Link>
    </Button>
  )
}
