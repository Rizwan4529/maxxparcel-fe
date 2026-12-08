import { useEffect, useState } from "react"

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; done: boolean }

function remaining(target: number): Countdown {
  const ms = Math.max(0, target - Date.now())
  const s = Math.floor(ms / 1000)
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    done: ms === 0,
  }
}

/** Ticks every second until the target time. */
export function useCountdown(target: Date): Countdown {
  const time = target.getTime()
  const [state, setState] = useState(() => remaining(time))

  useEffect(() => {
    const id = window.setInterval(() => setState(remaining(time)), 1000)
    return () => window.clearInterval(id)
  }, [time])

  return state
}

/** Midnight tonight, local time: daily flash deals reset then. */
export function endOfToday() {
  const d = new Date()
  d.setHours(24, 0, 0, 0)
  return d
}

/** Midnight at the end of this Sunday: the weekly deal resets then. */
export function endOfWeek() {
  const d = new Date()
  const daysToMonday = (8 - d.getDay()) % 7 || 7
  d.setDate(d.getDate() + daysToMonday)
  d.setHours(0, 0, 0, 0)
  return d
}

export const pad2 = (n: number) => String(n).padStart(2, "0")
