import { useEffect, useRef } from "react"
import { pad2, useCountdown } from "@/hooks/use-countdown"

/**
 * Time left to `target` ("2d 04:12:09"); calls onZero once when it reaches zero so the page can reload the auction.
 * urgent: under an hour left.
 */
export function useAuctionCountdown(target: Date | null, onZero?: () => void) {
  const t = useCountdown(target ?? new Date(0))
  const fired = useRef(false)
  const done = !target || t.done
  useEffect(() => {
    if (target && t.done && !fired.current) {
      fired.current = true
      onZero?.()
    }
  }, [target, t.done, onZero])
  const hours = t.days * 24 + t.hours
  const text = done ? "0:00:00" : t.days > 0 ? `${t.days}d ${pad2(t.hours)}:${pad2(t.minutes)}:${pad2(t.seconds)}` : `${pad2(hours)}:${pad2(t.minutes)}:${pad2(t.seconds)}`
  const spoken = done ? "now" : t.days > 0 ? `${t.days} days and ${t.hours} hours` : `${hours} hours and ${t.minutes} minutes`
  return { ...t, done, urgent: !done && t.days === 0 && t.hours === 0, text, spoken }
}
