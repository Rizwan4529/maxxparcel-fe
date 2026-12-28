import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type StatusTab = { key: string; label: string; count?: number; /** The count needs someone */ urgent?: boolean }

/**
 * The row of views above a list (All, To do, Shipped…). On a phone it scrolls sideways: the edge fades while there is
 * more that way, and the chosen view is always scrolled into sight.
 */
export function StatusTabs({ label, tabs, value, onChange, className }: { label: string; tabs: StatusTab[]; value: string; onChange: (key: string) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setMore({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
    check()
    el.addEventListener("scroll", check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", check)
      observer.disconnect()
    }
  }, [tabs.length])

  useEffect(() => {
    const el = ref.current
    const active = el?.querySelector<HTMLElement>("[aria-current=page]")
    if (el && active) el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2 })
  }, [value])

  const mask = `linear-gradient(to right, ${more.left ? "transparent, black 2.5rem" : "black, black"}, ${more.right ? "black calc(100% - 3.5rem), transparent" : "black, black"})`

  return (
    <nav aria-label={label} className={cn("-mx-4 mb-4 sm:mx-0", className)}>
      <div ref={ref} style={{ maskImage: mask, WebkitMaskImage: mask }} className="scrollbar-none relative flex gap-1 overflow-x-auto px-4 pb-1 sm:px-0">
        {tabs.map((t) => {
          const active = t.key === value
          return (
            <button
              key={t.key || "all"}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onChange(t.key)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none lg:h-9",
                active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cn(
                    "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                    active ? "bg-background/20" : t.urgent && t.count > 0 ? "bg-brand-accent text-white" : "bg-muted text-foreground",
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
