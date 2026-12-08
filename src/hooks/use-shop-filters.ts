import { useCallback, useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { filtersToParams, parseFilters, type ShopFilters } from "@/lib/shop-filters"

/** Shop filters stored in the URL query string, so they survive reloads and can be shared. */
export function useShopFilters() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(params), [params])

  const update = useCallback(
    (patch: Partial<ShopFilters>) => {
      setParams((prev) => filtersToParams({ ...parseFilters(prev), ...patch }), { replace: true, preventScrollReset: true })
    },
    [setParams],
  )

  /** Clear filters but keep the search query and sort order. */
  const clearAll = useCallback(() => {
    setParams(
      (prev) => {
        const f = parseFilters(prev)
        return filtersToParams({ ...f, categories: [], min: null, max: null, type: null, rating: null, inStock: false })
      },
      { replace: true, preventScrollReset: true },
    )
  }, [setParams])

  return { filters, update, clearAll }
}
