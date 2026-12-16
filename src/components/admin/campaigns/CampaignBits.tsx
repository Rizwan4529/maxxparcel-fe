import { STATUS_LABELS, type CampaignStatus } from "@/lib/admin/campaigns"
import { cn } from "@/lib/utils"

const TONE: Record<CampaignStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-info/12 text-info-ink",
  sending: "bg-primary/12 text-primary",
  paused: "bg-warning/15 text-warning-ink",
  completed: "bg-success/12 text-success-ink",
  cancelled: "bg-destructive/10 text-destructive",
}

export function CampaignStatusPill({ status }: { status: CampaignStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", TONE[status])}>
      {status === "sending" && <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden />}
      {STATUS_LABELS[status]}
    </span>
  )
}

export function ProgressBar({ value, className, label }: { value: number; className?: string; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}
