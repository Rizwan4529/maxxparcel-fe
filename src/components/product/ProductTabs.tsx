// Reviews are commented out until the store has a reviews feature (Rizwi, 2026-12-11)
// import { useState } from "react"
import { /* BadgeCheck, */ Check /* , ThumbsUp */ } from "lucide-react"
import type { Product } from "@/data/types"
// import { getProductReviews, getRatingBreakdown } from "@/data/product-reviews"
import { RichText } from "@/components/content/RichText"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
// import { Rating } from "@/components/shop/Rating"
// import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"

export type ProductTab = "description" | "specs" | "history" | "included" | "how" | "reviews"

type ProductTabsProps = {
  product: Product
  value: ProductTab
  onValueChange: (tab: ProductTab) => void
}

const HOW_IT_WORKS = [
  { title: "Place your order", text: "Check out like any other product. You'll get a short brief form by email right away." },
  { title: "Kickoff call", text: "Within one business day we meet (online) to agree goals, content and timeline." },
  { title: "Design and build", text: "We share progress every few days. You review and request changes in each round." },
  { title: "Launch and handover", text: "We deliver the final files or launch your site, then support you after launch." },
]

// const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

export function ProductTabs({ product, value, onValueChange }: ProductTabsProps) {
  const isService = product.type === "service"
  const tabs: { value: ProductTab; label: string }[] = isService
    ? [
        { value: "description", label: "Description" },
        { value: "included", label: "What's included" },
        { value: "how", label: "How it works" },
        // { value: "reviews", label: `Reviews (${formatCount(product.reviewCount)})` },
      ]
    : [
        { value: "description", label: "Description" },
        { value: "specs", label: "Specs" },
        ...(product.history || product.collectorNotes ? [{ value: "history" as const, label: "History and notes" }] : []),
        // { value: "reviews", label: `Reviews (${formatCount(product.reviewCount)})` },
      ]

  return (
    <Tabs value={value} onValueChange={(v) => onValueChange(v as ProductTab)} className="gap-6">
      <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <TabsList className="h-12! w-max gap-1 rounded-full bg-card p-1 shadow-soft ring-1 ring-border">
          {tabs.map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="h-full rounded-full px-4 text-sm font-semibold data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-none sm:px-5"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <TabsContent value="description" className="max-w-3xl space-y-4 leading-relaxed text-muted-foreground">
        {product.longDescription.split("\n\n").map((para) => (
          <p key={para.slice(0, 24)}>{para}</p>
        ))}
        {isService && product.deliveryTime && (
          <p className="text-foreground">
            <strong>Delivery time:</strong> {product.deliveryTime}, starting from your kickoff call.
          </p>
        )}
      </TabsContent>

      {!isService && (
        <TabsContent value="specs">
          <dl className="max-w-3xl overflow-hidden rounded-2xl border bg-card">
            {product.specs.map((s, i) => (
              <div key={s.label} className={cn("grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-5 py-3.5 text-sm", i % 2 === 1 && "bg-muted/50")}>
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className="font-medium">{s.value}</dd>
              </div>
            ))}
          </dl>
        </TabsContent>
      )}

      {!isService && (
        <TabsContent value="history" className="max-w-3xl space-y-8">
          {[
            ["History", product.history],
            ["Collector notes", product.collectorNotes],
          ].map(
            ([title, html]) =>
              html && (
                <section key={title}>
                  <h3 className="mb-3 text-lg">{title}</h3>
                  <RichText html={html} />
                </section>
              ),
          )}
        </TabsContent>
      )}

      {isService && (
        <>
          <TabsContent value="included">
            <ul className="grid max-w-3xl gap-3 sm:grid-cols-2">
              {(product.included ?? []).map((item) => (
                <li key={item} className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm font-medium">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success/12 text-success-ink">
                    <Check className="size-4" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <dl className="mt-6 grid max-w-3xl gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {product.specs.map((s) => (
                <div key={s.label} className="flex justify-between gap-4 border-b py-2">
                  <dt className="text-muted-foreground">{s.label}</dt>
                  <dd className="text-right font-medium">{s.value}</dd>
                </div>
              ))}
            </dl>
          </TabsContent>
          <TabsContent value="how">
            <ol className="grid gap-4 md:grid-cols-4">
              {HOW_IT_WORKS.map((step, i) => (
                <li key={step.title} className="relative rounded-2xl border bg-card p-5">
                  <span className="grid size-9 place-items-center rounded-full bg-brand-gradient font-price text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-sans text-base font-bold tracking-normal">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </TabsContent>
        </>
      )}

      {/* <TabsContent value="reviews">
        <Reviews product={product} />
      </TabsContent> */}
    </Tabs>
  )
}

/*
function Reviews({ product }: { product: Product }) {
  const breakdown = getRatingBreakdown(product)
  const reviews = getProductReviews(product)
  const [helpful, setHelpful] = useState<Record<string, boolean>>({})

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="h-fit rounded-2xl border bg-card p-6 lg:sticky lg:top-36">
        <p className="font-price text-5xl leading-none">{product.rating.toFixed(1)}</p>
        <Rating value={product.rating} size="md" showValue={false} className="mt-3" />
        <p className="mt-2 text-sm text-muted-foreground">Based on {formatCount(product.reviewCount)} reviews</p>
        <ul className="mt-6 space-y-2.5" aria-label="Rating breakdown">
          {breakdown.map((b) => (
            <li key={b.stars} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 text-muted-foreground">{b.stars} star</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${b.share * 100}%` }} />
              </div>
              <span className="w-10 shrink-0 text-right text-muted-foreground tabular-nums">
                {Math.round(b.share * 100)}%
              </span>
              <span className="sr-only">{formatCount(b.count)} reviews</span>
            </li>
          ))}
        </ul>
      </div>

      <ul className="space-y-4">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-2xl border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Rating value={r.rating} />
              <time dateTime={r.date} className="text-xs text-muted-foreground">
                {dateFmt.format(new Date(r.date))}
              </time>
            </div>
            <h3 className="mt-3 font-sans text-base font-bold tracking-normal">{r.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="flex items-center gap-1.5 font-medium">
                {r.author}
                {r.verified && (
                  <span className="inline-flex items-center gap-1 text-xs font-normal text-success-ink">
                    <BadgeCheck className="size-3.5" aria-hidden /> Verified purchase
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setHelpful((h) => ({ ...h, [r.id]: !h[r.id] }))}
                aria-pressed={!!helpful[r.id]}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                  helpful[r.id] ? "border-primary bg-secondary text-secondary-foreground" : "hover:bg-accent",
                )}
              >
                <ThumbsUp className="size-3.5" aria-hidden /> Helpful ({r.helpful + (helpful[r.id] ? 1 : 0)})
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
*/
