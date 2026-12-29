import { parseApiDate } from "@/lib/format"
import { formatLocal, formatStore, visitorIsElsewhere } from "@/lib/admin/store-time"
import { cn } from "@/lib/utils"

/** A moment in store time (ET), with the visitor's own time under it when they're in another time zone. */
export function StoreTime({ at, long, className }: { at: string | null; long?: boolean; className?: string }) {
  if (!at) return <span className="text-muted-foreground">Not set</span>
  const moment = parseApiDate(at)
  return (
    <span className={cn("inline-flex flex-col whitespace-nowrap", className)}>
      <time dateTime={moment.toISOString()} className="tabular-nums">
        {formatStore(moment, long)}
      </time>
      {visitorIsElsewhere() && <span className="text-xs text-muted-foreground tabular-nums">{formatLocal(moment)} <span className="whitespace-nowrap">your time</span></span>}
    </span>
  )
}
