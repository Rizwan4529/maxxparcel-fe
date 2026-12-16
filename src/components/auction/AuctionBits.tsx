import { CalendarClock, CircleCheck, Radio } from "lucide-react"
import { pad2 } from "@/hooks/use-countdown"
import { useAuctionCountdown } from "@/hooks/use-auction-countdown"
import type { AuctionStatus } from "@/lib/auctions"
import { cn } from "@/lib/utils"

const CHIP: Record<AuctionStatus, { label: string; className: string; Icon: typeof Radio }> = {
  Live: { label: "Live now", className: "bg-brand-accent text-white", Icon: Radio },
  Scheduled: { label: "Upcoming", className: "bg-lavender text-brand-deep dark:bg-brand-deep/40 dark:text-brand-light", Icon: CalendarClock },
  Ended: { label: "Ended", className: "bg-muted text-muted-foreground", Icon: CircleCheck },
}

/** Live now / Upcoming / Ended. */
export function AuctionStatusChip({ status, className }: { status: AuctionStatus; className?: string }) {
  const { label, className: tone, Icon } = CHIP[status]
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", tone, className)}>
      {status === "Live" ? (
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-white/80 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-white" />
        </span>
      ) : (
        <Icon className="size-3.5" aria-hidden />
      )}
      {label}
    </span>
  )
}

/** "Ends in 1d 04:12:09" / "Starts in …" pill; red in the last hour. */
export function AuctionTimer({
  status,
  target,
  onZero,
  tone = "default",
  className,
}: {
  status: AuctionStatus
  target: Date | null
  onZero?: () => void
  tone?: "default" | "light"
  className?: string
}) {
  const c = useAuctionCountdown(status === "Ended" ? null : target, onZero)
  if (status === "Ended" || !target) return null
  const label = status === "Scheduled" ? "Starts in" : "Ends in"
  return (
    <p
      role="timer"
      aria-label={c.done ? (status === "Scheduled" ? "Starting now" : "Ending now") : `${label} ${c.spoken}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium",
        c.urgent
          ? "bg-error/12 text-error"
          : tone === "light"
            ? "bg-white/12 text-white"
            : "bg-secondary text-secondary-foreground",
        className,
      )}
    >
      <span>{c.done ? (status === "Scheduled" ? "Starting…" : "Closing…") : label}</span>
      {!c.done && (
        <span className="font-price tabular-nums" aria-hidden>
          {c.text}
        </span>
      )}
    </p>
  )
}

/** Big "days hours minutes seconds" tiles for the auction header (dark background). */
export function CountdownTiles({ target, onZero, className }: { target: Date | null; onZero?: () => void; className?: string }) {
  const c = useAuctionCountdown(target, onZero)
  const parts = [
    { label: "Days", value: c.days },
    { label: "Hours", value: c.hours },
    { label: "Min", value: c.minutes },
    { label: "Sec", value: c.seconds },
  ]
  return (
    <div role="timer" aria-label={c.spoken} className={cn("grid grid-cols-4 gap-2", className)}>
      {parts.map((p) => (
        <div
          key={p.label}
          aria-hidden
          className={cn(
            "rounded-2xl px-2 py-3 text-center ring-1 backdrop-blur",
            c.urgent ? "bg-error/20 ring-error/40" : "bg-white/8 ring-white/12",
          )}
        >
          <p className="font-price text-2xl leading-none tabular-nums sm:text-3xl">{pad2(p.value)}</p>
          <p className="mt-1.5 text-[11px] font-semibold tracking-wider text-white/60 uppercase">{p.label}</p>
        </div>
      ))}
    </div>
  )
}

/** Small pink pulsing dot shown next to "Auctions" while an auction is live. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative flex size-2", className)}>
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-accent opacity-70 motion-reduce:animate-none" />
      <span className="relative inline-flex size-2 rounded-full bg-brand-accent" />
      <span className="sr-only">(live now)</span>
    </span>
  )
}
