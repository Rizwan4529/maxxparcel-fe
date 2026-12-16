import { useId, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowUpDown, PackageSearch, Search, SlidersHorizontal, X } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Pager } from "@/components/content/Pager"
import { LotCard, LotCardSkeleton } from "@/components/auction/LotCard"
import { LoadError } from "@/components/auction/AuctionStates"
import { useRemote } from "@/hooks/use-remote"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { LOT_PAGE_SIZE, getAuctionLots, getLotFilterOptions, type LotFilterOptions } from "@/lib/auctions"
import { LOT_SORTS, lotFilterCount, lotFiltersFrom, lotFiltersToParams, toLotQuery, type LotFilters, type LotSort } from "@/lib/auction-filters"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type Update = (patch: Partial<LotFilters>) => void

/** One auction's lots with server-side filters, sorting and pages, all kept in the address. */
export function LotGrid({ auctionId, live, refreshKey }: { auctionId: number; live: boolean; refreshKey: number }) {
  const [params, setParams] = useSearchParams()
  const filters = lotFiltersFrom(params)
  const [sheetOpen, setSheetOpen] = useState(false)
  const query = lotFiltersToParams(filters).toString()

  const options = useRemote(`options|${auctionId}`, (signal) => getLotFilterOptions(auctionId, signal))
  const lots = useRemote(`lots|${auctionId}|${query}|${refreshKey}`, (signal) =>
    getAuctionLots(auctionId, toLotQuery(filters), (filters.page - 1) * LOT_PAGE_SIZE, signal),
  )
  // Bids move while the auction is live: refresh the cards every 30 seconds while the tab is open
  useVisibleInterval(lots.reload, 30_000, live)

  const update: Update = (patch) => {
    const next = lotFiltersToParams({ ...filters, page: 1, ...patch })
    // Keep anything else in the address (there is nothing else today, but tabs or anchors may come)
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const clearAll = () => setParams(filters.sort === "ending-soon" ? {} : { sort: filters.sort }, { replace: true, preventScrollReset: true })
  const count = lotFilterCount(filters)
  const shown = lots.data ?? lots.stale
  const total = shown?.count ?? 0

  const panel = <LotFilterPanel filters={filters} update={update} options={options.data} />

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-[136px] max-h-[calc(100dvh-152px)] overflow-y-auto overscroll-contain rounded-2xl border bg-card p-5 shadow-soft">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-sans text-base font-bold tracking-normal">Filters</h2>
            {count > 0 && (
              <button type="button" onClick={clearAll} className="text-sm font-semibold text-primary hover:underline">
                Clear all
              </button>
            )}
          </div>
          {panel}
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mb-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              <strong className="font-semibold text-foreground">{total}</strong> {total === 1 ? "lot" : "lots"}
            </p>
            <LotSortSelect value={filters.sort} onChange={(sort) => update({ sort })} className="hidden md:flex" />
          </div>
          <LotChips filters={filters} options={options.data} update={update} clearAll={clearAll} />
        </div>

        {!shown && lots.loading ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3" aria-busy="true" aria-label="Loading lots">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <LotCardSkeleton />
              </li>
            ))}
          </ul>
        ) : lots.error && !shown ? (
          <LoadError message={lots.error} onRetry={lots.reload} />
        ) : total === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
              <PackageSearch className="size-7" aria-hidden />
            </span>
            <h2 className="mt-4 text-xl">{filters.q ? `No lots match “${filters.q}”` : "No lots match these filters"}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Try removing a filter or widening the bid range.</p>
            {count > 0 && (
              <Button size="xl" className="mt-6" onClick={clearAll}>
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <ul className={cn("grid grid-cols-2 gap-3 transition-opacity sm:gap-5 md:grid-cols-3", lots.loading && "opacity-60")}>
              {shown!.lots.map((lot) => (
                <li key={lot.auctionLotId}>
                  <LotCard lot={lot} />
                </li>
              ))}
            </ul>
            <Pager className="mt-10" page={filters.page} totalPages={Math.ceil(total / LOT_PAGE_SIZE)} />
          </>
        )}
      </div>

      {/* Mobile: floating "Filter & sort" button and a bottom sheet, like the shop */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center md:bottom-6 lg:hidden">
        <Button
          size="xl"
          onClick={() => setSheetOpen(true)}
          className="pointer-events-auto rounded-full bg-ink px-6 text-white shadow-lift ring-1 ring-white/20 hover:bg-ink/90 dark:bg-white dark:text-ink dark:hover:bg-white/90"
        >
          <SlidersHorizontal data-icon="inline-start" />
          Filter & sort
          {count > 0 && <span className="grid size-6 place-items-center rounded-full bg-brand-accent text-xs font-bold text-white">{count}</span>}
        </Button>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[88dvh] gap-0 rounded-t-3xl p-0">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="font-heading text-lg font-extrabold">Filter & sort</SheetTitle>
            <SheetDescription className="sr-only">Narrow down the lots and choose the order</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5 py-2">
            <fieldset className="border-b py-4">
              <legend className="mb-3 text-[0.95rem] font-semibold">Sort by</legend>
              <RadioGroup value={filters.sort} onValueChange={(v) => update({ sort: v as LotSort })} className="gap-1">
                {LOT_SORTS.map((o) => (
                  <div key={o.value} className="flex items-center gap-3 px-1 py-1.5">
                    <RadioGroupItem value={o.value} id={`m-lot-sort-${o.value}`} className="size-[18px]" />
                    <Label htmlFor={`m-lot-sort-${o.value}`} className="flex-1 cursor-pointer text-sm font-normal">
                      {o.label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
            {panel}
          </div>
          <SheetFooter className="flex-row gap-3 border-t p-4">
            <Button size="xl" variant="outline" className="flex-1" onClick={clearAll} disabled={count === 0}>
              Clear all
            </Button>
            <Button size="xl" className="flex-[2]" onClick={() => setSheetOpen(false)}>
              Show {total} {total === 1 ? "lot" : "lots"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function LotSortSelect({ value, onChange, className }: { value: LotSort; onChange: (v: LotSort) => void; className?: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as LotSort)}>
      <SelectTrigger aria-label="Sort lots" className={cn("h-10! min-w-52 rounded-btn bg-card", className)}>
        <ArrowUpDown className="size-4 text-muted-foreground" aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {LOT_SORTS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const TYPES = [
  { value: "all", label: "Everything" },
  { value: "physical", label: "Products" },
  { value: "service", label: "Services" },
] as const

function LotFilterPanel({ filters, update, options }: { filters: LotFilters; update: Update; options: LotFilterOptions | null }) {
  const id = useId()
  const categories = options?.categories ?? []
  const showType = (options?.types.length ?? 0) > 1
  const floor = Math.floor(options?.price.min ?? 0)
  const ceiling = Math.ceil(options?.price.max ?? 0)
  const showPrice = ceiling > floor
  const sections = ["search", categories.length > 0 && "category", showPrice && "price", showType && "type", "bids"].filter(Boolean) as string[]

  const toggle = (slug: string, on: boolean) =>
    update({ categories: on ? [...filters.categories, slug] : filters.categories.filter((c) => c !== slug) })

  return (
    <Accordion type="multiple" defaultValue={sections} key={sections.join()} className="w-full">
      <AccordionItem value="search">
        <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Search lots</AccordionTrigger>
        <AccordionContent>
          <LotSearch key={filters.q} value={filters.q} onCommit={(q) => update({ q })} />
        </AccordionContent>
      </AccordionItem>

      {categories.length > 0 && (
        <AccordionItem value="category">
          <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Category</AccordionTrigger>
          <AccordionContent>
            <ul className="space-y-1">
              {categories.map((c) => {
                const cid = `${id}-cat-${c.slug}`
                return (
                  <li key={c.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                    <Checkbox
                      id={cid}
                      checked={filters.categories.includes(c.slug)}
                      onCheckedChange={(v) => toggle(c.slug, v === true)}
                      className="size-[18px]"
                    />
                    <Label htmlFor={cid} className="flex-1 cursor-pointer text-sm font-normal">
                      {c.name}
                    </Label>
                  </li>
                )
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>
      )}

      {showPrice && (
        <AccordionItem value="price">
          <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Current bid</AccordionTrigger>
          <AccordionContent>
            <BidRange
              key={`${filters.min}-${filters.max}-${floor}-${ceiling}`}
              floor={floor}
              ceiling={ceiling}
              min={filters.min}
              max={filters.max}
              onCommit={(lo, hi) => update({ min: lo > floor ? lo : null, max: hi < ceiling ? hi : null })}
            />
          </AccordionContent>
        </AccordionItem>
      )}

      {showType && (
        <AccordionItem value="type">
          <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Type</AccordionTrigger>
          <AccordionContent>
            <RadioGroup
              value={filters.type ?? "all"}
              onValueChange={(v) => update({ type: v === "all" ? null : (v as LotFilters["type"]) })}
              aria-label="Lot type"
              className="gap-1"
            >
              {TYPES.map((o) => (
                <div key={o.value} className="flex items-center gap-3 px-1 py-1.5">
                  <RadioGroupItem value={o.value} id={`${id}-type-${o.value}`} className="size-[18px]" />
                  <Label htmlFor={`${id}-type-${o.value}`} className="flex-1 cursor-pointer text-sm font-normal">
                    {o.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </AccordionContent>
        </AccordionItem>
      )}

      <AccordionItem value="bids" className="border-b-0">
        <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Bids</AccordionTrigger>
        <AccordionContent>
          <div className="flex items-center justify-between gap-3 px-1 py-1.5">
            <div>
              <Label htmlFor={`${id}-nobids`} className="cursor-pointer text-sm font-normal">
                No bids yet
              </Label>
              <p id={`${id}-nobids-hint`} className="text-xs text-muted-foreground">
                Lots still at their starting bid
              </p>
            </div>
            <Switch id={`${id}-nobids`} aria-describedby={`${id}-nobids-hint`} checked={filters.noBids} onCheckedChange={(v) => update({ noBids: v })} />
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function LotSearch({ value, onCommit }: { value: string; onCommit: (q: string) => void }) {
  const [text, setText] = useState(value)
  return (
    <form
      role="search"
      className="relative px-1 pt-1"
      onSubmit={(e) => {
        e.preventDefault()
        onCommit(text.trim())
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-4 mt-0.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== value && onCommit(text.trim())}
        placeholder="Title, brand or category"
        aria-label="Search lots"
        className="h-10 rounded-btn pl-9"
      />
    </form>
  )
}

function BidRange({
  floor,
  ceiling,
  min,
  max,
  onCommit,
}: {
  floor: number
  ceiling: number
  min: number | null
  max: number | null
  onCommit: (lo: number, hi: number) => void
}) {
  const [range, setRange] = useState<[number, number]>([Math.max(floor, min ?? floor), Math.min(max ?? ceiling, ceiling)])
  const step = ceiling - floor > 1000 ? 25 : 5
  return (
    <div className="px-1 pt-2">
      <Slider
        min={floor}
        max={ceiling}
        step={step}
        minStepsBetweenThumbs={1}
        value={range}
        onValueChange={(v) => setRange([v[0], v[1]])}
        onValueCommit={(v) => onCommit(v[0], v[1])}
        thumbLabels={["Lowest bid", "Highest bid"]}
      />
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="rounded-lg border bg-background px-2.5 py-1 tabular-nums">{formatPrice(range[0])}</span>
        <span className="text-muted-foreground">to</span>
        <span className="rounded-lg border bg-background px-2.5 py-1 tabular-nums">{formatPrice(range[1])}</span>
      </div>
    </div>
  )
}

function LotChips({ filters, options, update, clearAll }: { filters: LotFilters; options: LotFilterOptions | null; update: Update; clearAll: () => void }) {
  const chips: { key: string; label: string; remove: Partial<LotFilters> }[] = []
  if (filters.q) chips.push({ key: "q", label: `“${filters.q}”`, remove: { q: "" } })
  for (const slug of filters.categories) {
    const name = options?.categories.find((c) => c.slug === slug)?.name ?? slug
    chips.push({ key: `cat-${slug}`, label: name, remove: { categories: filters.categories.filter((c) => c !== slug) } })
  }
  if (filters.min !== null || filters.max !== null) {
    const label =
      filters.min !== null && filters.max !== null
        ? `${formatPrice(filters.min)} to ${formatPrice(filters.max)}`
        : filters.min !== null
          ? `From ${formatPrice(filters.min)}`
          : `Up to ${formatPrice(filters.max!)}`
    chips.push({ key: "price", label, remove: { min: null, max: null } })
  }
  if (filters.type) chips.push({ key: "type", label: filters.type === "service" ? "Services" : "Products", remove: { type: null } })
  if (filters.noBids) chips.push({ key: "nobids", label: "No bids yet", remove: { noBids: false } })
  if (chips.length === 0) return null

  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      <AnimatePresence initial={false}>
        {chips.map((c) => (
          <motion.li key={c.key} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
            <button
              type="button"
              onClick={() => update(c.remove)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-2 pl-3 text-sm font-medium text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              aria-label={`Remove filter: ${c.label}`}
            >
              {c.label}
              <X className="size-3.5" aria-hidden />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
      {chips.length > 1 && (
        <li>
          <button type="button" onClick={clearAll} className="h-8 px-2 text-sm font-semibold text-primary hover:underline">
            Clear all
          </button>
        </li>
      )}
    </ul>
  )
}
