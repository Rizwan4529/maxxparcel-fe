import { Fragment } from "react"
import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type Crumb = { label: string; to?: string }

export function Breadcrumbs({ items, className, tone = "default" }: { items: Crumb[]; className?: string; tone?: "default" | "light" }) {
  const muted = tone === "light" ? "text-white/65 hover:text-white" : "text-muted-foreground hover:text-foreground"
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((c, i) => (
          <Fragment key={c.label}>
            {i > 0 && (
              <li aria-hidden>
                <ChevronRight className={cn("size-3.5", tone === "light" ? "text-white/40" : "text-muted-foreground/60")} />
              </li>
            )}
            <li className="min-w-0">
              {c.to ? (
                <Link to={c.to} className={cn("transition-colors", muted)}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className={cn("line-clamp-1 font-medium", tone === "light" ? "text-white" : "text-foreground")}>
                  {c.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
