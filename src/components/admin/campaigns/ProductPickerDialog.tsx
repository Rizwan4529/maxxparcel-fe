import { useDeferredValue, useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Check, LayoutGrid, PackageSearch, RectangleHorizontal, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CATEGORIES_KEY, PRODUCT_TYPES, categoryTree, listCategories } from "@/lib/admin/catalogue"
import { pickProducts, type ProductCard } from "@/lib/admin/campaigns"
import { cn } from "@/lib/utils"

export type ProductLayout = "grid" | "spotlight"
const MAX = 12
const selectClass = "h-10 min-w-0 rounded-xl border bg-card px-3 text-sm"

/**
 * "Insert products": any product on sale (PC parts, tech, services, digital goods), searched by name, brand or SKU
 * and narrowed by category and type. Picked in order; shown as cards two a row or one big product each.
 */
export function ProductPickerDialog({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert: (layout: ProductLayout, cards: ProductCard[]) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        {open && <Picker onClose={() => onOpenChange(false)} onInsert={onInsert} />}
      </DialogContent>
    </Dialog>
  )
}

function Picker({ onClose, onInsert }: { onClose: () => void; onInsert: (layout: ProductLayout, cards: ProductCard[]) => void }) {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("")
  const [type, setType] = useState("")
  const [layout, setLayout] = useState<ProductLayout>("grid")
  const [picked, setPicked] = useState<ProductCard[]>([])
  const term = useDeferredValue(search.trim())

  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal), staleTime: 300_000 })
  const products = useQuery({
    queryKey: ["admin", "campaign-products", term, category, type],
    queryFn: ({ signal }) => pickProducts({ search: term, category, type }, signal),
    placeholderData: keepPreviousData,
  })

  const toggle = (card: ProductCard) =>
    setPicked((now) => (now.some((c) => c.id === card.id) ? now.filter((c) => c.id !== card.id) : now.length >= MAX ? now : [...now, card]))

  return (
    <>
      <DialogHeader className="border-b px-6 pt-6 pb-4">
        <DialogTitle>Insert products</DialogTitle>
        <DialogDescription>Pick up to {MAX} products from the shop. Each card shows its photo and price and links to the product.</DialogDescription>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search products</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, brand or SKU"
              className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary"
            />
          </label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={selectClass}>
            <option value="">All categories</option>
            {categoryTree(categories.data ?? []).map((c) => [
              <option key={c.id} value={c.id}>
                {c.name}
              </option>,
              ...c.children.map((child) => (
                <option key={child.id} value={child.id}>
                  {"   "}
                  {child.name}
                </option>
              )),
            ])}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Product type" className={selectClass}>
            <option value="">Any type</option>
            {PRODUCT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </DialogHeader>

      <div className="min-h-64 flex-1 overflow-y-auto px-6 py-4">
        {products.isPending ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : !products.data?.length ? (
          <div className="py-14 text-center">
            <PackageSearch className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-2 font-semibold">No products found</p>
            <p className="text-sm text-muted-foreground">Only products on sale with a photo can go in an email.</p>
          </div>
        ) : (
          <ul className={cn("grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3", products.isFetching && "opacity-60")}>
            {products.data.map((card) => {
              const index = picked.findIndex((c) => c.id === card.id)
              const on = index >= 0
              return (
                <li key={card.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(card)}
                    disabled={!on && picked.length >= MAX}
                    className={cn(
                      "group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-[border-color,box-shadow] hover:border-primary/60 disabled:opacity-50",
                      on && "border-primary ring-4 ring-primary/15",
                    )}
                  >
                    <span className="block aspect-[4/3] overflow-hidden bg-muted/50 p-3">
                      <img src={card.image} alt="" loading="lazy" className="size-full object-contain" />
                    </span>
                    <span className="flex flex-1 flex-col gap-0.5 p-3">
                      <span className="line-clamp-2 text-sm leading-snug font-semibold">{card.title}</span>
                      <span className="truncate text-xs text-muted-foreground">{[card.category, card.type !== "Physical" ? card.type : null].filter(Boolean).join(" · ")}</span>
                      <span className="mt-auto pt-1 text-sm font-bold tabular-nums">
                        {card.price}
                        {card.was && <s className="ml-1.5 text-xs font-normal text-muted-foreground">{card.was}</s>}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "absolute top-2 right-2 grid size-7 place-items-center rounded-full border-2 text-xs font-bold transition-colors",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-white/80 bg-black/20 text-transparent",
                      )}
                      aria-hidden
                    >
                      {on ? index + 1 : <Check className="size-3.5" />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <DialogFooter className="m-0 gap-3 border-t px-6 py-4 max-sm:flex-col! max-sm:flex-nowrap! sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border p-0.5" role="radiogroup" aria-label="How they show">
          {(
            [
              ["grid", LayoutGrid, "Cards, two a row"],
              ["spotlight", RectangleHorizontal, "One big each"],
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={layout === key}
              onClick={() => setLayout(key)}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium", layout === key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 max-sm:action-row-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!picked.length}
            onClick={() => {
              onInsert(layout, picked)
              onClose()
            }}
          >
            {picked.length ? `Insert ${picked.length} product${picked.length === 1 ? "" : "s"}` : "Pick products"}
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}
