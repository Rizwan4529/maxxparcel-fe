import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import { applyPageMeta, setStructuredData, type PageMeta } from "@/lib/seo"

const PAGE_DATA_ID = "page-structured-data"

/**
 * Set the page's title, description, preview image and canonical link.
 * Pass null while the page's data loads to leave the head as it is; optional schema.org data is
 * added for the page and removed when it unmounts.
 */
export function usePageMeta(meta: PageMeta | null, structuredData: object | null = null) {
  const { pathname } = useLocation()
  const metaKey = meta ? JSON.stringify(meta) : null
  const dataKey = structuredData ? JSON.stringify(structuredData) : null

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
