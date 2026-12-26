import { useEffect, useId, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, keepPreviousData } from "@tanstack/react-query"
import { CirclePlay, CornerDownLeft, Loader2, Package, Receipt, Search, User } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { adminSearch, type SearchResults } from "@/lib/admin/api"
import { searchGuides } from "@/lib/admin/guides"
import { orderStatusText } from "@/lib/admin/orders"
import { formatPrice } from "@/lib/format"
import { useAdminAuthStore } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"
import { cn } from "@/lib/utils"

type Hit = { key: string; group: string; title: string; detail: string; Icon: typeof Package } & ({ href: string; guide?: undefined } | { guide: string; href?: undefined })

function toHits(r: SearchResults | undefined): Hit[] {
  if (!r) return []
  return [
    ...(r.orders ?? []).map((o) => ({
      key: `o${o.id}`,
      group: "Orders",
      title: o.order_number,
      detail: [o.customer_email, orderStatusText(o.status), formatPrice(Number(o.total_amount))].filter(Boolean).join(" · "),
      href: `/admin/orders/${o.id}`,
      Icon: Receipt,
    })),
    ...(r.customers ?? []).map((c) => ({
      key: `c${c.id}`,
      group: "Customers",
      title: c.full_name || c.email,
      detail: c.email,
      href: `/admin/customers/${c.id}`,
      Icon: User,
    })),
    ...(r.products ?? []).map((p) => ({
      key: `p${p.id}`,
      group: "Products",
      title: p.title,
      detail: [p.sku, p.availability?.replace("_", " ")].filter(Boolean).join(" · "),
      href: `/admin/products/${p.id}`,
      Icon: Package,
    })),
  ]
}

/** Debounces a value so the search waits for a pause in typing. */
function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** The header's search button; Ctrl/⌘ K opens it from anywhere in the admin. */
export function AdminSearch() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 w-full max-w-sm items-center gap-2.5 rounded-full border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="truncate sm:hidden">Search</span>
        <span className="hidden truncate sm:inline">Search orders, customers, products</span>
        <kbd className="ml-auto hidden shrink-0 rounded-md border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-semibold whitespace-nowrap lg:inline">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="top-[12vh] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Search the admin</DialogTitle>
          <DialogDescription className="sr-only">Orders by number or email, customers by email or name, products by title or SKU</DialogDescription>
          {open && <SearchPanel onClose={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const term = useDebounced(q.trim(), 200)
  const listId = useId()
  const results = useQuery({
    queryKey: ["admin", "search", term],
    queryFn: ({ signal }) => adminSearch(term, signal),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  })
  const permissions = useAdminAuthStore((s) => s.permissions)
  const startGuide = useGuidePlayer((s) => s.start)
  const guides: Hit[] = (term.length >= 2 ? searchGuides(term, permissions) : []).map((g) => ({ key: `g${g.id}`, group: "Show me how", title: g.title, detail: "Step by step, on the screen", guide: g.id, Icon: CirclePlay }))
  const hits = term.length >= 2 ? [...guides, ...toHits(results.data)] : []
  const current = Math.min(active, Math.max(0, hits.length - 1))

  const go = (hit: Hit | undefined) => {
    if (!hit) return
    onClose()
    if (hit.guide) startGuide(hit.guide)
    else navigate(hit.href!)
  }

  return (
    <div>
      <div className="flex items-center gap-3 border-b px-4">
        {results.isFetching ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden /> : <Search className="size-4 text-muted-foreground" aria-hidden />}
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault()
              setActive((i) => Math.min(i + 1, hits.length - 1))
            } else if (e.key === "ArrowUp") {
              e.preventDefault()
              setActive((i) => Math.max(i - 1, 0))
            } else if (e.key === "Enter") {
              e.preventDefault()
              go(hits[current])
            }
          }}
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={hits[current] ? `${listId}-${hits[current].key}` : undefined}
          aria-label="Search"
          placeholder="Order number, email, product title or SKU"
          className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <kbd className="rounded-md border bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Esc</kbd>
      </div>

      <div className="max-h-[60vh] overflow-y-auto p-2">
        {term.length < 2 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">Type at least two characters.</p>
        ) : hits.length === 0 && !results.isFetching ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">Nothing matches “{term}”.</p>
        ) : (
          <ul id={listId} role="listbox" aria-label="Results">
            {hits.map((hit, i) => {
              const showGroup = i === 0 || hits[i - 1].group !== hit.group
              return (
                <li key={hit.key} role="presentation">
                  {showGroup && <p className="px-3 pt-3 pb-1.5 text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">{hit.group}</p>}
                  <div
                    id={`${listId}-${hit.key}`}
                    role="option"
                    aria-selected={i === current}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(hit)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5",
                      i === current ? "bg-primary/10 text-foreground" : "text-foreground/90",
                    )}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      <hit.Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{hit.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>
                    </span>
                    {i === current && <CornerDownLeft className="size-4 text-muted-foreground" aria-hidden />}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
