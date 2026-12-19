/**
 * Page title, description, link preview (Open Graph / Twitter) and canonical URL, kept in <head>.
 * The site is a single-page app: crawlers that run JavaScript (Google) read these after render,
 * index.html carries the defaults for those that don't.
 */

export const SITE_NAME = "Maxxparcel"
export const DEFAULT_TITLE = "Maxxparcel | PC parts, tech and digital services"
export const DEFAULT_DESCRIPTION =
  "Maxxparcel is a modern online store for GPUs, CPUs, laptops, peripherals and digital services like website development and design."

/** Public address of the storefront (canonical links, previews). Falls back to where the page is served. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "")

export const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`

export type PageMeta = {
  /** Page name; " | Maxxparcel" is added. Leave out for the default title. */
  title?: string
  description?: string
  /** Absolute image URL for link previews */
  image?: string
  /** "website" (default), "article" or "product" */
  type?: string
  /** Path for the canonical link; defaults to the current path without the query */
  path?: string
  /** Keep the page out of search results (account, checkout, emailed links) */
  noindex?: boolean
}

function setMeta(attr: "name" | "property", key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (content === null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement("meta")
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement("link")
    el.rel = "canonical"
    document.head.appendChild(el)
  }
  el.href = href
}

/** Short plain-text description from a longer text (or HTML). */
export function summarize(text: string | null | undefined, max = 160) {
  const plain = (text ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()
  if (plain.length <= max) return plain
  return `${plain.slice(0, max - 1).replace(/\s+\S*$/, "")}…`
}

/**
 * A product's search snippet: its own summary, with the buying sentence after it when the summary alone is short.
 * Same rule as the server's first load (maxxparcel-be apps/seo/pages.py product_page).
 */
export function productDescription(summary: string | null | undefined, pitch: string) {
  const own = summarize(summary)
  return own.length >= 120 ? own : summarize(`${own} ${pitch}`.trim())
}

export function applyPageMeta(meta: PageMeta) {
  // The server's copy of the page data (first load only): the page sets its own from here on
  document.head.querySelectorAll('script[type="application/ld+json"][data-ssr]').forEach((el) => el.remove())
  const title = meta.title ? `${meta.title} | ${SITE_NAME}` : DEFAULT_TITLE
  const description = meta.description ? summarize(meta.description) : DEFAULT_DESCRIPTION
  const url = `${SITE_URL}${meta.path ?? window.location.pathname}`
  const image = meta.image || DEFAULT_IMAGE

  document.title = title
  setMeta("name", "description", description)
  setMeta("name", "robots", meta.noindex ? "noindex, nofollow" : null)
  setMeta("property", "og:site_name", SITE_NAME)
  setMeta("property", "og:title", meta.title ?? DEFAULT_TITLE)
  setMeta("property", "og:description", description)
  setMeta("property", "og:type", meta.type ?? "website")
  setMeta("property", "og:url", url)
  setMeta("property", "og:image", image)
  setMeta("name", "twitter:card", "summary_large_image")
  setMeta("name", "twitter:title", meta.title ?? DEFAULT_TITLE)
  setMeta("name", "twitter:description", description)
  setMeta("name", "twitter:image", image)
  setCanonical(url)
}

/** Add, replace or (with null) remove a schema.org JSON-LD block. */
export function setStructuredData(id: string, data: object | null) {
  const existing = document.getElementById(id)
  if (!data) {
    existing?.remove()
    return
  }
  const el = existing ?? Object.assign(document.createElement("script"), { id, type: "application/ld+json" })
  el.textContent = JSON.stringify(data).replace(/</g, "\\u003c")
  if (!existing) document.head.appendChild(el)
}
