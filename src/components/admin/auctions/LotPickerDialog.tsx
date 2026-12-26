import { useDeferredValue, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Check, ImageOff, Loader2, PackageSearch, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { listPickable, type PickableProduct } from "@/lib/admin/auctions"
import { G } from "@/lib/admin/guide-targets"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Search the products that can join an auction and pick several at once. */
export function LotPickerDialog({
  open,
  onOpenChange,
  exclude,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Products already in the auction */
  exclude: Set<number>
  onAdd: (products: PickableProduct[]) => void
}) {
  const [search, setSearch] = useState("")
  const query = useDeferredValue(search.trim())
  const [picked, setPicked] = useState<Map<number, PickableProduct>>(new Map())
  const results = useQuery({
    queryKey: ["admin", "auction-pickable", query],
    queryFn: ({ signal }) => listPickable(query, signal),
    enabled: open,
  })
  const rows = (results.data ?? []).filter((p) => !exclude.has(p.id))

  const toggle = (p: PickableProduct) =>
    setPicked((current) => {
      const next = new Map(current)
      if (next.has(p.id)) next.delete(p.id)
      else next.set(p.id, p)
      return next
    })

  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) {
      setPicked(new Map())
      setSearch("")
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-5 pb-4">
          <DialogTitle>Add products</DialogTitle>
          <DialogDescription>Products that are in stock, on the store and not in another auction.</DialogDescription>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, brand or SKU"
              aria-label="Search products"
              className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
          </div>
        </DialogHeader>
        <div className="max-h-[52vh] min-h-56 overflow-y-auto p-2" aria-busy={results.isFetching}>
          {results.isLoading ? (
            <div className="grid h-48 place-items-center text-muted-foreground">
              <Loader2 className="size-5 animate-spin" aria-label="Loading products" />
            </div>
          ) : rows.length === 0 ? (
            <div className="grid h-48 place-items-center text-center">
              <div>
                <PackageSearch className="mx-auto size-8 text-muted-foreground" aria-hidden />
                <p className="mt-2 font-semibold">{query ? "No products match" : "No products are free for an auction"}</p>
                <p className="text-sm text-muted-foreground">{query ? "Try another word." : "Products on sale and in stock show up here."}</p>
              </div>
            </div>
          ) : (
            <ul className="space-y-1" data-guide={G.auctionPick}>
              {rows.map((p) => {
                const on = picked.has(p.id)
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => toggle(p)}
                      aria-pressed={on}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none",
                        on ? "bg-secondary" : "hover:bg-muted/60",
                      )}
                    >
                      <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", on ? "border-primary bg-primary text-primary-foreground" : "bg-card")} aria-hidden>
                        {on && <Check className="size-3.5" />}
                      </span>
                      {p.thumbnail ? (
                        <img src={p.thumbnail} alt="" className="size-10 shrink-0 rounded-lg border bg-muted object-cover" />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
                          <ImageOff className="size-4" aria-hidden />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm font-semibold">{p.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {[p.category?.name, p.product_type].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="text-sm font-medium tabular-nums">{formatPrice(Number(p.price))}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <DialogFooter className="m-0 border-t p-4">
          <p className="mr-auto self-center text-sm text-muted-foreground">{picked.size ? `${picked.size} selected` : "Pick one or more"}</p>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button
            data-guide={G.auctionPickAdd}
            disabled={!picked.size}
            onClick={() => {
              onAdd([...picked.values()])
              close(false)
            }}
          >
            Add {picked.size || ""} {picked.size === 1 ? "product" : "products"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
