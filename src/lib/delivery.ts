import { STORE } from "@/lib/store-config"

const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" })

/** Add business days (Mon to Fri), skipping weekends. */
export function addBusinessDays(from: Date, days: number) {
  const d = new Date(from)
  let added = 0
  while (added < days) {
    d.setDate(d.getDate() + 1)
    const wd = d.getDay()
    if (wd !== 0 && wd !== 6) added++
  }
  return d
}

/** Today's dispatch cutoff, or null if it has passed or it's the weekend. */
export function dispatchCutoff(now = new Date()) {
  const wd = now.getDay()
  if (wd === 0 || wd === 6) return null
  const cutoff = new Date(now)
  cutoff.setHours(STORE.dispatchCutoffHour, 0, 0, 0)
  return now < cutoff ? cutoff : null
}

/** Estimated arrival for standard shipping (2 business days after dispatch). */
export function estimatedDelivery(express = false, now = new Date()) {
  const dispatch = dispatchCutoff(now) ? now : addBusinessDays(now, 1)
  return dayFmt.format(addBusinessDays(dispatch, express ? 1 : 2))
}

/** Service kickoff: the next business day. */
export const serviceKickoff = (now = new Date()) => dayFmt.format(addBusinessDays(now, 1))

export const formatDay = (d: Date) => dayFmt.format(d)
