import type { PostState } from "@/lib/admin/content"
import { cn } from "@/lib/utils"

const TONE: Record<PostState, { pill: string; dot: string }> = {
  Draft: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
  Scheduled: { pill: "bg-info/10 text-info-ink", dot: "bg-info" },
  Published: { pill: "bg-success/12 text-success-ink", dot: "bg-success" },
}

export function PostStatePill({ state }: { state: PostState }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONE[state].pill)}>
      <span className={cn("size-1.5 rounded-full", TONE[state].dot)} aria-hidden />
      {state}
    </span>
  )
}
