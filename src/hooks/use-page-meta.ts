import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import { applyPageMeta, setStructuredData, type PageMeta } from "@/lib/seo"

const PAGE_DATA_ID = "page-structured-data"

type Data = Record<string, unknown>

/** Several schema.org items go in one block as a @graph */
function combine(data: Data | Data[] | null): Data | null {
  if (!data) return null
  if (!Array.isArray(data)) return data
  const items = data.filter(Boolean)
  if (items.length === 0) return null
  if (items.length === 1) return items[0]
  const graph = items.map((item) => {
    const rest = { ...item }
    delete rest["@context"]
    return rest
  })
  return { "@context": "https://schema.org", "@graph": graph }
}

/**
 * Set the page's title, description, preview image and canonical link.
 * Pass null while the page's data loads to leave the head as it is; optional schema.org data (one item or a
 * list) is added for the page and removed when it unmounts.
 */
export function usePageMeta(meta: PageMeta | null, structuredData: Data | Data[] | null = null) {
  const { pathname } = useLocation()
  const metaKey = meta ? JSON.stringify(meta) : null
  const combined = combine(structuredData)
  const dataKey = combined ? JSON.stringify(combined) : null

  useEffect(() => {
    if (!metaKey) return
    applyPageMeta({ path: pathname, ...(JSON.parse(metaKey) as PageMeta) })
  }, [metaKey, pathname])

  useEffect(() => {
    if (!dataKey) return undefined
    setStructuredData(PAGE_DATA_ID, JSON.parse(dataKey) as object)
    return () => setStructuredData(PAGE_DATA_ID, null)
  }, [dataKey])
}
