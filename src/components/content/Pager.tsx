import { Link, useLocation, useSearchParams } from "react-router-dom"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function pageList(page: number, total: number) {
  const pages = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total))
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap")
    out.push(p)
  })
  return out
}

/** Numbered pages kept in ?page= so every page has its own address. */
export function Pager({ page, totalPages, className }: { page: number; totalPages: number; className?: string }) {
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  if (totalPages <= 1) return null

  const href = (p: number) => {
    const next = new URLSearchParams(params)
    if (p <= 1) next.delete("page")
    else next.set("page", String(p))
    const qs = next.toString()
    return `${pathname}${qs ? `?${qs}` : ""}`
  }
  const item = "grid h-10 min-w-10 place-items-center rounded-full px-3 text-sm font-semibold transition-colors"

  return (
    <nav aria-label="Pages" className={cn("flex items-center justify-center gap-1.5", className)}>
      {page > 1 ? (
        <Link to={href(page - 1)} className={cn(item, "border bg-card hover:bg-accent")} aria-label="Previous page">
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      ) : (
        <span className={cn(item, "border bg-card opacity-40")} aria-hidden>
          <ChevronLeft className="size-4" />
        </span>
      )}
      {pageList(page, totalPages).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={p}
            to={href(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={`Page ${p}`}
            className={cn(item, p === page ? "bg-brand-gradient text-white shadow-glow" : "hover:bg-accent")}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages ? (
        <Link to={href(page + 1)} className={cn(item, "border bg-card hover:bg-accent")} aria-label="Next page">
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span className={cn(item, "border bg-card opacity-40")} aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  )
}
