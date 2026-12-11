import { useId, useState } from "react"
// import { Star } from "lucide-react" // rating filter is commented out below (no reviews yet)
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { categoryFamily, topCategories } from "@/data"
import type { CategorySlug, Product, ProductType } from "@/data/types"
import { /* RATING_OPTIONS, */ type ShopFilters } from "@/lib/shop-filters"
import { formatPrice } from "@/lib/format"

type FilterPanelProps = {
  filters: ShopFilters
  update: (patch: Partial<ShopFilters>) => void
  /** Products on this page before filters, used for counts */
  pool: Product[]
  priceMax: number
  hideCategory?: boolean
  hideType?: boolean
}

const TYPE_OPTIONS: { value: "all" | ProductType; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "physical", label: "Products" },
  { value: "service", label: "Services" },
]

export function FilterPanel({ filters, update, pool, priceMax, hideCategory, hideType }: FilterPanelProps) {
  const id = useId()
  // "rating" is left out while the store has no reviews
  const sections = [!hideCategory && "category", "price", !hideType && "type", "availability"].filter(
    Boolean,
  ) as string[]

  const toggleCategory = (slug: CategorySlug, on: boolean) =>
    update({ categories: on ? [...filters.categories, slug] : filters.categories.filter((c) => c !== slug) })

  return (
    <Accordion type="multiple" defaultValue={sections} className="w-full">
      {!hideCategory && (
        <AccordionItem value="category">
          <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Category</AccordionTrigger>
          <AccordionContent>
            <ul className="space-y-1">
              {topCategories().map((c) => {
                const family = categoryFamily(c.slug)
                const count = pool.filter((p) => family.includes(p.category)).length
                const cid = `${id}-cat-${c.slug}`
                return (
                  <li key={c.slug} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                    <Checkbox
                      id={cid}
                      checked={filters.categories.includes(c.slug)}
                      onCheckedChange={(v) => toggleCategory(c.slug, v === true)}
                      className="size-[18px]"
                    />
                    <Label htmlFor={cid} className="flex-1 cursor-pointer text-sm font-normal">
                      {c.name}
                    </Label>
                    <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                  </li>
                )
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>
      )}

      <AccordionItem value="price">
        <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Price</AccordionTrigger>
        <AccordionContent>
          {/* Remount when the URL values change so the slider shows them */}
          <PriceFilter
            key={`${filters.min}-${filters.max}-${priceMax}`}
            min={filters.min}
            max={filters.max}
            ceiling={priceMax}
            onCommit={(lo, hi) => update({ min: lo > 0 ? lo : null, max: hi < priceMax ? hi : null })}
          />
        </AccordionContent>
      </AccordionItem>

      {!hideType && (
        <AccordionItem value="type">
          <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Type</AccordionTrigger>
          <AccordionContent>
            <RadioGroup
              value={filters.type ?? "all"}
              onValueChange={(v) => update({ type: v === "all" ? null : (v as ProductType) })}
              aria-label="Product type"
              className="gap-1"
            >
              {TYPE_OPTIONS.map((o) => {
                const rid = `${id}-type-${o.value}`
                const count = o.value === "all" ? pool.length : pool.filter((p) => p.type === o.value).length
                return (
                  <div key={o.value} className="flex items-center gap-3 px-1 py-1.5">
                    <RadioGroupItem value={o.value} id={rid} className="size-[18px]" />
                    <Label htmlFor={rid} className="flex-1 cursor-pointer text-sm font-normal">
                      {o.label}
                    </Label>
                    <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                  </div>
                )
              })}
            </RadioGroup>
          </AccordionContent>
        </AccordionItem>
      )}

      {/* No reviews yet: rating filter hidden until a reviews feature exists
      <AccordionItem value="rating">
        <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Rating</AccordionTrigger>
        <AccordionContent>
          <RadioGroup
            value={filters.rating === null ? "any" : String(filters.rating)}
            onValueChange={(v) => update({ rating: v === "any" ? null : Number(v) })}
            aria-label="Minimum rating"
            className="gap-1"
          >
            {(["any", ...RATING_OPTIONS] as const).map((r) => {
              const rid = `${id}-rating-${r}`
              return (
                <div key={r} className="flex items-center gap-3 px-1 py-1.5">
                  <RadioGroupItem value={String(r)} id={rid} className="size-[18px]" />
                  <Label htmlFor={rid} className="flex flex-1 cursor-pointer items-center gap-1.5 text-sm font-normal">
                    {r === "any" ? (
                      "Any rating"
                    ) : (
                      <>
                        <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
                        {r} and up
                      </>
                    )}
                  </Label>
                </div>
              )
            })}
          </RadioGroup>
        </AccordionContent>
      </AccordionItem>
      */}

      <AccordionItem value="availability" className="border-b-0">
        <AccordionTrigger className="text-[0.95rem] font-semibold hover:no-underline">Availability</AccordionTrigger>
        <AccordionContent>
          <div className="flex items-center gap-3 px-1 py-1.5">
            <Checkbox
              id={`${id}-stock`}
              checked={filters.inStock}
              onCheckedChange={(v) => update({ inStock: v === true })}
              className="size-[18px]"
            />
            <Label htmlFor={`${id}-stock`} className="cursor-pointer text-sm font-normal">
              In stock only
            </Label>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function PriceFilter({
  min,
  max,
  ceiling,
  onCommit,
}: {
  min: number | null
  max: number | null
  ceiling: number
  onCommit: (lo: number, hi: number) => void
}) {
  const [range, setRange] = useState<[number, number]>([min ?? 0, Math.min(max ?? ceiling, ceiling)])
  const step = ceiling > 1000 ? 25 : 5

  return (
    <div className="px-1 pt-2">
      <Slider
        min={0}
        max={ceiling}
        step={step}
        minStepsBetweenThumbs={1}
        value={range}
        onValueChange={(v) => setRange([v[0], v[1]])}
        onValueCommit={(v) => onCommit(v[0], v[1])}
        thumbLabels={["Minimum price", "Maximum price"]}
      />
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="rounded-lg border bg-background px-2.5 py-1 tabular-nums">{formatPrice(range[0])}</span>
        <span className="text-muted-foreground">to</span>
        <span className="rounded-lg border bg-background px-2.5 py-1 tabular-nums">
          {formatPrice(range[1])}
        </span>
      </div>
    </div>
  )
}
