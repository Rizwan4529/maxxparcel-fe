import { useEffect, useEffectEvent } from "react"

/**
 * Calls `tick` every `ms` while `enabled` and the tab is visible, and once right away when the tab comes back
 * (live bids are polled this way, like Bidalot: no websockets).
 */
export function useVisibleInterval(tick: () => void, ms: number, enabled: boolean) {
  const onTick = useEffectEvent(tick)
  useEffect(() => {
    if (!enabled) return
    let id: number | undefined
    const start = () => {
      window.clearInterval(id)
      id = window.setInterval(() => onTick(), ms)
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        onTick()
        start()
      } else {
        window.clearInterval(id)
      }
    }
    if (document.visibilityState === "visible") start()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.clearInterval(id)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [ms, enabled])
}
