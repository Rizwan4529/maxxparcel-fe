import type { AuctionStage, BidState } from "@/lib/admin/auctions"
import { cn } from "@/lib/utils"

const STAGE_TONES: Record<AuctionStage, { pill: string; dot: string }> = {
  Draft: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
  Scheduled: { pill: "bg-info/10 text-info-ink", dot: "bg-info" },
  Live: { pill: "bg-brand-accent/10 text-brand-accent-ink", dot: "bg-brand-accent animate-pulse" },
  Ended: { pill: "bg-warning/12 text-warning-ink", dot: "bg-warning" },
  Settled: { pill: "bg-success/12 text-success-ink", dot: "bg-success" },
}

export function AuctionStagePill({ stage, className }: { stage: AuctionStage; className?: string }) {
  const tone = STAGE_TONES[stage] ?? STAGE_TONES.Draft
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone.pill, className)}>
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden />
      {stage === "Ended" ? "Settling" : stage}
    </span>
  )
}

const BID_TONES: Record<BidState, string> = {
  Leading: "bg-success/12 text-success-ink",
  Outbid: "bg-muted text-muted-foreground",
  Won: "bg-primary/10 text-primary",
  "Payment failed": "bg-error/10 text-error",
  Lost: "bg-muted text-muted-foreground",
  Settling: "bg-warning/12 text-warning-ink",
}

export function BidStatePill({ state }: { state: BidState }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", BID_TONES[state])}>{state === "Won" ? "Won · charged" : state}</span>
}
