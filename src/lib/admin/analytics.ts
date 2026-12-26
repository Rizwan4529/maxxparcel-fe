import { adminApi } from "@/lib/admin/api"
import { dateToStore } from "@/lib/admin/store-time"
import { formatCount, formatPrice } from "@/lib/format"

export const OVERVIEW_KEY = ["admin", "overview"]
export const INSIGHTS_KEY = ["admin", "insights"]

export type ProductType = "Physical" | "Service" | "Digital"
export const PRODUCT_TYPES: ProductType[] = ["Physical", "Service", "Digital"]
export const TYPE_LABELS: Record<ProductType, string> = { Physical: "Physical", Service: "Services", Digital: "Digital" }
/** Series colours follow the entity, never its rank */
export const TYPE_COLORS: Record<ProductType, string> = { Physical: "var(--viz-1)", Service: "var(--viz-2)", Digital: "var(--viz-3)" }
export const SERIES_COLORS = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)", "var(--viz-4)", "var(--viz-5)"]
export const OTHER_COLOR = "var(--viz-other)"

export type Bucket = "day" | "week" | "month"
export type RangeInfo = { date_from: string; date_to: string; days: number; bucket: Bucket; previous_from: string; previous_to: string }
export type Kpi<T = string | number> = { current: T; previous: T; change: number | null }

export type SeriesRow = { period: string; orders: number; revenue?: string } & Partial<Record<ProductType, string>>

export type Overview = {
  range: RangeInfo
  kpis: {
    orders: Kpi<number>
    units: Kpi<number>
    new_customers: Kpi<number>
    revenue?: Kpi<string>
    average_order?: Kpi<string>
    profit?: Kpi<string>
  }
  has_cost_prices: boolean
  series: SeriesRow[]
  by_type?: { type: ProductType; sales: string; units: number; orders: number }[]
  top_products: { id: number; title: string; slug: string; type: ProductType; units: number; sales?: string }[]
  top_categories: { id: number | null; name: string; units: number; sales?: string }[]
  to_ship?: number
  services_to_start?: number
  open_requests?: number
  recent_orders?: {
    id: number
    order_number: string
    type: "Sale" | "Auction"
    status: string
    paid_at: string
    units: number
    customer: { name: string; email: string }
    total_amount?: string
  }[]
  low_stock?: { threshold: number; count: number; out: number; items: { id: number; title: string; sku: string; stock: number }[] }
  live_auctions?: { id: number; title: string; end_date: string | null; end_time: string | null; lots: number; lots_with_bids: number; bids: number; bidders: number }[]
  alerts?: { id: number; title: string; message: string; created_at: string }[]
}

export type AuctionResult = {
  id: number
  title: string
  end_date: string
  lots: number
  sold: number
  sell_through: number | null
  average_hammer: string | null
  average_start: string | null
  hammer_total: string
  bids: number
  bidders_per_lot: number | null
}

export type Insights = {
  range: RangeInfo
  auctions: {
    totals: { auctions: number; lots: number; sold: number; sell_through: number | null; average_hammer: string | null; average_start: string | null; bidders_per_lot: number | null }
    rows: AuctionResult[]
  }
  sales: {
    by_type: SeriesRow[]
    categories: { key: string; id: number | null; name: string; sales: string; units: number }[]
    series: ({ period: string } & Record<string, string>)[]
  }
  promos: { code: string; id: number | null; percent: number | null; orders: number; discount: string; revenue: string; used_count: number | null; max_uses: number | null; is_active: boolean }[]
  newsletter: {
    totals: { joined: number; left: number; net: number; confirmed_now: number }
    series: { period: string; joined: number; left: number; total: number }[]
  }
}

export type DateRange = { from: string; to: string }

export const getOverview = (range: DateRange, signal?: AbortSignal) =>
  adminApi<Overview>("analytics/v1/overview/admin/", { query: { date_from: range.from, date_to: range.to }, signal })

export const getInsights = (range: DateRange, signal?: AbortSignal) =>
  adminApi<Insights>("analytics/v1/insights/admin/", { query: { date_from: range.from, date_to: range.to }, signal })

/* Date ranges, in store days (the backend counts days in the store's time zone) */

export type RangePreset = "today" | "7d" | "30d" | "90d" | "custom"
export const RANGE_PRESETS: { key: Exclude<RangePreset, "custom">; label: string; short: string; days: number }[] = [
  { key: "today", label: "Today", short: "Today", days: 1 },
  { key: "7d", label: "Last 7 days", short: "7 days", days: 7 },
  { key: "30d", label: "Last 30 days", short: "30 days", days: 30 },
  { key: "90d", label: "Last 90 days", short: "90 days", days: 90 },
]

const pad = (n: number) => String(n).padStart(2, "0")
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** "2026-12-05" as a local calendar date (no time zone shift) */
export const dayDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d)
}
export const storeToday = () => dateToStore(new Date()).date

export function presetRange(preset: Exclude<RangePreset, "custom">): DateRange {
  const to = storeToday()
  const days = RANGE_PRESETS.find((p) => p.key === preset)?.days ?? 30
  const from = dayDate(to)
  from.setDate(from.getDate() - (days - 1))
  return { from: isoDay(from), to }
}

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const dayYearFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" })

/** Axis label for a chart bucket */
export function periodLabel(iso: string, bucket: Bucket) {
  if (bucket === "month") return monthFmt.format(dayDate(iso))
  return dayFmt.format(dayDate(iso))
}

/** Tooltip / table label for a chart bucket */
export function periodLong(iso: string, bucket: Bucket) {
  if (bucket === "month") return monthFmt.format(dayDate(iso))
  if (bucket === "week") return `Week of ${dayFmt.format(dayDate(iso))}`
  return dayYearFmt.format(dayDate(iso))
}

/** "Dec 1 – Dec 30, 2026" */
export function rangeText(range: { date_from: string; date_to: string }) {
  if (range.date_from === range.date_to) return dayYearFmt.format(dayDate(range.date_to))
  const from = dayDate(range.date_from)
  const to = dayDate(range.date_to)
  const left = from.getFullYear() === to.getFullYear() ? dayFmt.format(from) : dayYearFmt.format(from)
  return `${left} – ${dayYearFmt.format(to)}`
}

export const money = (value: string | number | null | undefined) => formatPrice(Number(value ?? 0))
export const count = (value: number | null | undefined) => formatCount(value ?? 0)
export const toNumber = (value: string | number | null | undefined) => Number(value ?? 0)

const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 })
const compactNum = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
export const axisMoney = (n: number) => compactUsd.format(n)
export const axisCount = (n: number) => compactNum.format(n)
