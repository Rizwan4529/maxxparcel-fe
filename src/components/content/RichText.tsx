import { useMemo, type MouseEvent } from "react"
import { useNavigate } from "react-router-dom"
import DOMPurify from "dompurify"
import { cn } from "@/lib/utils"

// Links written in the admin open external sites in a new tab, safely
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.getAttribute("href")?.startsWith("http")) {
    node.setAttribute("target", "_blank")
    node.setAttribute("rel", "noopener noreferrer")
  }
})

/** Plain text (no tags) keeps its line breaks as paragraphs. */
function toHtml(value: string) {
  if (/<[a-z][\s\S]*>/i.test(value)) return value
  return value
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
    .join("")
}

/** Rich text written in the admin (blog posts, policy pages), cleaned with DOMPurify before it is shown. */
export function RichText({ html, className }: { html: string; className?: string }) {
  const navigate = useNavigate()
  const clean = useMemo(
    () => DOMPurify.sanitize(toHtml(html), { USE_PROFILES: { html: true }, FORBID_TAGS: ["style", "form", "input", "button"] }),
    [html],
  )

  // Links to the store's own pages ("/returns") move inside the app instead of reloading it (keyboard Enter on a link fires click too)
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const link = (e.target as HTMLElement).closest("a")
    const href = link?.getAttribute("href")
    if (!link || !href?.startsWith("/") || href.startsWith("//") || link.target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    navigate(href)
  }

  return <div className={cn("rich-text", className)} onClick={onClick} dangerouslySetInnerHTML={{ __html: clean }} />
}
