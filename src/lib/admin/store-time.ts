/**
 * Auction dates are entered and stored in the store's time zone (US Eastern). These helpers turn a store date + time
 * into a real moment and show moments both in store time and in the visitor's own time.
 */
export const STORE_TIME_ZONE = "America/New_York"

const parts = (date: Date, timeZone: string) => {
  const out: Record<string, number> = {}
  for (const p of new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date)) {
    if (p.type !== "literal") out[p.type] = Number(p.value)
  }
  return out
}

/** "2026-12-20" + "15:55" in store time → the real moment (handles daylight saving). */
export function storeToDate(date: string, time: string): Date | null {
  const [y, m, d] = date.split("-").map(Number)
  const [h, min] = (time || "00:00").split(":").map(Number)
  if (!y || !m || !d || Number.isNaN(h) || Number.isNaN(min)) return null
  const wall = Date.UTC(y, m - 1, d, h, min)
  let guess = wall
  // Two passes settle the offset, also right next to a daylight saving change
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(guess), STORE_TIME_ZONE)
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
    guess += wall - shown
  }
  return new Date(guess)
}

/** The moment as a store date and time, for form fields. */
export function dateToStore(moment: Date): { date: string; time: string } {
  const p = parts(moment, STORE_TIME_ZONE)
  const pad = (n: number) => String(n).padStart(2, "0")
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` }
}

const storeFmt = new Intl.DateTimeFormat("en-US", { timeZone: STORE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const storeDayFmt = new Intl.DateTimeFormat("en-US", { timeZone: STORE_TIME_ZONE, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const localFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" })

/** "Dec 20, 3:55 PM ET" (long: with weekday and year) */
export const formatStore = (moment: Date, long = false) => `${(long ? storeDayFmt : storeFmt).format(moment)} ET`

/** "Sun 8:55 PM GMT+5": the same moment on the visitor's clock */
export const formatLocal = (moment: Date) => localFmt.format(moment)

/** True when the visitor's clock is not on store time (then showing both helps) */
export const visitorIsElsewhere = () => Intl.DateTimeFormat().resolvedOptions().timeZone !== STORE_TIME_ZONE

/** "2d 4h", "3h 12m", "4m 05s", or "Ended" */
export function timeLeft(ms: number) {
  if (ms <= 0) return "Ended"
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d) return `${d}d ${h}h`
  if (h) return `${h}h ${m}m`
  return `${m}m ${String(s % 60).padStart(2, "0")}s`
}

/** How long an auction runs: "5 min", "3 h 20 min", "7 days", "2 days 4 h" */
export function runLength(ms: number) {
  const minutes = Math.round(ms / 60_000)
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  if (d) return `${d} ${d === 1 ? "day" : "days"}${h ? ` ${h} h` : ""}`
  if (h) return `${h} h${m ? ` ${m} min` : ""}`
  return `${m} min`
}
