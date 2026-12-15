const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

/** $1,999 for whole amounts, $39.99 otherwise. */
export function formatPrice(amount: number) {
  return Number.isInteger(amount) ? usdWhole.format(amount) : usd.format(amount)
}

/** Round money to cents to avoid floating point drift. */
export const roundMoney = (n: number) => Math.round(n * 100) / 100

export const formatCount = (n: number) => new Intl.NumberFormat("en-US").format(n)

/** The API sends times as "YYYY-MM-DD HH:MM:SS" in UTC (no zone suffix). */
export function parseApiDate(value: string) {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`)
}

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" })
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

/** "just now", "5 minutes ago", "yesterday", then a short date. */
export function timeAgo(date: Date, now = new Date()) {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) return "just now"
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute")
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour")
  if (abs < 7 * 86400) return relative.format(Math.round(seconds / 86400), "day")
  return shortDate.format(date)
}
