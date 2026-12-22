import { useSearchParams } from "react-router-dom"

export const PAGE_SIZES = [10, 25, 50, 100]

export type TableParams = {
  page: number
  pageSize: number
  sort: { id: string; desc: boolean } | null
  search: string
  /** Every other ?key=value in the URL (the page's own filters) */
  filters: Record<string, string>
  setPage: (page: number) => void
  setPageSize: (size: number) => void
  setSort: (sort: { id: string; desc: boolean } | null) => void
  setSearch: (search: string) => void
  setFilter: (key: string, value: string | null) => void
  /** Several filters in one go (separate setFilter calls in a row would each start from the same URL) */
  setFilters: (changes: Record<string, string | null>) => void
  clearFilters: () => void
  /** limit / offset / order / order_by / search plus the filters, ready for the API */
  query: Record<string, string | number>
}

// "open" is a side panel over the list (not a filter)
const RESERVED = new Set(["page", "size", "sort", "q", "open"])

/**
 * A list page's state in the URL (?page=2&size=25&sort=-created_at&q=gold&status=Active), so a filtered view can be
 * bookmarked, shared and survives a reload. Changing a filter, the search or the page size goes back to page 1.
 */
export function useTableParams({ defaultSort = "-created_at", defaultSize = 25 }: { defaultSort?: string; defaultSize?: number } = {}): TableParams {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get("page")) || 1)
  const size = Number(params.get("size"))
  const pageSize = PAGE_SIZES.includes(size) ? size : defaultSize
  const rawSort = params.get("sort") ?? defaultSort
  const sort = rawSort ? { id: rawSort.replace(/^-/, ""), desc: rawSort.startsWith("-") } : null
  const search = params.get("q") ?? ""
  const filters = Object.fromEntries([...params.entries()].filter(([k]) => !RESERVED.has(k)))

  const update = (changes: Record<string, string | null>, resetPage = true) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(changes)) {
          if (v === null || v === "") next.delete(k)
          else next.set(k, v)
        }
        if (resetPage) next.delete("page")
        return next
      },
      { replace: true },
    )

  return {
    page,
    pageSize,
    sort,
    search,
    filters,
    setPage: (p) => update({ page: p > 1 ? String(p) : null }, false),
    setPageSize: (s) => update({ size: s === defaultSize ? null : String(s) }),
    setSort: (s) => update({ sort: s ? `${s.desc ? "-" : ""}${s.id}` : "" }, false),
    setSearch: (q) => update({ q: q.trim() || null }),
    setFilter: (k, v) => update({ [k]: v }),
    setFilters: (changes) => update(changes),
    clearFilters: () => update({ q: null, ...Object.fromEntries(Object.keys(filters).map((k) => [k, null])) }),
    query: {
      limit: pageSize,
      offset: (page - 1) * pageSize,
      ...(sort ? { order: sort.desc ? "desc" : "asc", order_by: sort.id } : {}),
      ...(search ? { search } : {}),
      ...filters,
    },
  }
}
