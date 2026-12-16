import type { LotQuery } from "@/lib/auctions"

/** The lot grid's sorts (the server does the sorting: marketplace/v1/lot/public/?auction=&sort=). */
export const LOT_SORTS = [
  // Every lot of an auction closes at the same time, so "ending soonest" is the lot order
  { value: "ending-soon", label: "Ending soonest" },
  { value: "most-bids", label: "Most bids" },
  { value: "price-asc", label: "Lowest bid first" },
  { value: "price-desc", label: "Highest bid first" },
  { value: "newest", label: "Newest lots" },
] as const

export type LotSort = (typeof LOT_SORTS)[number]["value"]

export type LotFilters = {
  q: string
  categories: string[]
  type: "physical" | "service" | null
  min: number | null
  max: number | null
  noBids: boolean
  sort: LotSort
  page: number
}

const num = (v: string | null) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null)

export function lotFiltersFrom(params: URLSearchParams): LotFilters {
  const sort = params.get("sort")
  const type = params.get("type")
  return {
    q: params.get("q")?.trim() ?? "",
    categories: (params.get("cat") ?? "").split(",").filter(Boolean),
    type: type === "physical" || type === "service" ? type : null,
    min: num(params.get("min")),
    max: num(params.get("max")),
    noBids: params.get("no_bids") === "1",
    sort: LOT_SORTS.some((s) => s.value === sort) ? (sort as LotSort) : "ending-soon",
    page: Math.max(1, Number(params.get("page")) || 1),
  }
}

/** Only the values that differ from the defaults, so the address stays short. */
export function lotFiltersToParams(f: LotFilters) {
  const p = new URLSearchParams()
  if (f.q) p.set("q", f.q)
  if (f.categories.length) p.set("cat", f.categories.join(","))
  if (f.type) p.set("type", f.type)
  if (f.min !== null) p.set("min", String(f.min))
  if (f.max !== null) p.set("max", String(f.max))
  if (f.noBids) p.set("no_bids", "1")
  if (f.sort !== "ending-soon") p.set("sort", f.sort)
  if (f.page > 1) p.set("page", String(f.page))
  return p
}

export const lotFilterCount = (f: LotFilters) =>
  (f.q ? 1 : 0) + f.categories.length + (f.type ? 1 : 0) + (f.min !== null || f.max !== null ? 1 : 0) + (f.noBids ? 1 : 0)

export const toLotQuery = (f: LotFilters): LotQuery => ({
  q: f.q || undefined,
  cat: f.categories.join(",") || undefined,
  type: f.type ?? undefined,
  min: f.min ?? undefined,
  max: f.max ?? undefined,
  no_bids: f.noBids,
  sort: f.sort === "ending-soon" ? undefined : f.sort,
})
