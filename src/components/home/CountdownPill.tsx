import { Clock } from "lucide-react"
import { pad2, useCountdown } from "@/hooks/use-countdown"
import { cn } from "@/lib/utils"

/** "Ends in 05:12:44" pill for time-limited deals. */
export function CountdownPill({ target, className }: { target: Date; className?: string }) {
  const t = useCountdown(target)
  const hours = t.days * 24 + t.hours
  return (
    <p
      role="timer"
      aria-label={`Ends in ${hours} hours and ${t.minutes} minutes`}
      className={cn("inline-flex items-center gap-2 rounded-full bg-ink px-3.5 py-2 text-sm text-white dark:bg-white dark:text-ink", className)}
    >
      <Clock className="size-4 text-brand-light dark:text-primary" aria-hidden />
      <span>Ends in</span>
      <span className="font-price tabular-nums" aria-hidden>
        {pad2(hours)}:{pad2(t.minutes)}:{pad2(t.seconds)}
      </span>
    </p>
  )
}
