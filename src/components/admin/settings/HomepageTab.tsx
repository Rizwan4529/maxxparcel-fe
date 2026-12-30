import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpToLine,
  Crown,
  ExternalLink,
  Flame,
  Gavel,
  GripVertical,
  ImageIcon,
  LayoutGrid,
  Loader2,
  Megaphone,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  TriangleAlert,
  Wrench,
  X,
  Zap,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { HeroReplaceDialog } from "@/components/admin/catalogue/HeroReplaceDialog"
import { SaveBar, SettingsCard, TabLoading } from "@/components/admin/settings/SettingsKit"
import { useDebounced } from "@/hooks/use-debounced"
import { ApiError, errorMessage } from "@/lib/api"
import { PRODUCTS_KEY, listProducts, type ProductRow } from "@/lib/admin/catalogue"
import { ANNOUNCEMENT_TONE_CLASS } from "@/lib/content"
import { useAdminMutation } from "@/lib/admin/query"
import {
  HOMEPAGE_KEY,
  getHomepage,
  saveHomepage,
  type BusinessSettings,
  type HeroProduct,
  type HomeCategory,
  type HomeProduct,
  type HomeSection,
  type Homepage,
} from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"

/**
 * Settings > Homepage: everything the homepage shows, in its real order. The hero picks are changed here (saved at
 * once, with Undo); the automatic sections can only be viewed.
 */
export function HomepageTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const homepage = useQuery({ queryKey: HOMEPAGE_KEY, queryFn: ({ signal }) => getHomepage(signal) })
  if (homepage.isPending) return <TabLoading label="Loading homepage" />
  if (!homepage.data)
    return (
      <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <p className="font-semibold">The homepage settings didn't load</p>
        <Button className="mt-4" variant="outline" onClick={() => homepage.refetch()}>
          Try again
        </Button>
      </div>
    )
  return <HomepageEditor data={homepage.data} settings={settings} canEdit={canEdit} />
}

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Where a pick is fixed: its own editor (coins open on the Coins page) */
const editHref = (product: Pick<HomeProduct, "id" | "category">) =>
  `/admin/${product.category && /coin/i.test(product.category) ? "coins" : "products"}/${product.id}`

function HomepageEditor({ data, settings, canEdit }: { data: Homepage; settings: BusinessSettings; canEdit: boolean }) {
  const [categories, setCategories] = useState<HomeCategory[]>(data.categories)
  const save = useAdminMutation(() => saveHomepage({ categories: categories.map((c) => ({ id: c.id, is_featured: c.is_featured })) }), {
    invalidate: [HOMEPAGE_KEY],
  })
  const dirty = JSON.stringify(categories.map((c) => [c.id, c.is_featured])) !== JSON.stringify(data.categories.map((c) => [c.id, c.is_featured]))
  const featuredCount = categories.filter((c) => c.is_featured).length

  return (
    <div className="space-y-5">
      <HeroCard data={data} canEdit={canEdit} />

      {(data.sections ?? []).map((section) => (
        <AutomaticSection key={section.key} section={section} />
      ))}

      <SettingsCard
        icon={<LayoutGrid />}
        title="Categories"
        description="The order categories appear in across the shop. Featured ones get a tile on the homepage."
        action={
          <span className={cn("rounded-full px-2.5 py-1 font-price text-xs font-semibold", featuredCount > data.featured_max ? "bg-error/10 text-destructive" : "bg-muted text-muted-foreground")}>
            {featuredCount}/{data.featured_max} featured
          </span>
        }
      >
        <ol className="divide-y overflow-hidden rounded-xl border">
          {categories.map((category, index) => (
            <li key={category.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
              <span className="w-5 shrink-0 text-center font-price text-sm text-muted-foreground max-sm:hidden">{index + 1}</span>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", category.is_featured ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                <CategoryIcon name={category.icon} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{category.name}</p>
                <p className="text-[0.8rem] text-muted-foreground">
                  {category.type}
                  {category.status !== "Active" ? " · Hidden" : ""}
                </p>
              </div>
              <label className="flex shrink-0 items-center gap-2 text-[0.8rem] font-medium text-muted-foreground">
                <span className="max-sm:sr-only">Featured</span>
                <Switch
                  checked={category.is_featured}
                  disabled={!canEdit || (!category.is_featured && featuredCount >= data.featured_max)}
                  onCheckedChange={(on) => setCategories((list) => list.map((c) => (c.id === category.id ? { ...c, is_featured: on } : c)))}
                  aria-label={`Feature ${category.name} on the homepage`}
                />
              </label>
              {canEdit && (
                <div className="flex shrink-0 items-center">
                  <Button size="icon-sm" variant="ghost" onClick={() => setCategories((list) => move(list, index, index - 1))} disabled={index === 0} aria-label={`Move ${category.name} up`}>
                    <ArrowUp className="size-3.5" aria-hidden />
                  </Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => setCategories((list) => move(list, index, index + 1))} disabled={index === categories.length - 1} aria-label={`Move ${category.name} down`}>
                    <ArrowDown className="size-3.5" aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
        {!featuredCount && <p className="mt-3 text-[0.8rem] text-muted-foreground">With none featured, the homepage shows the first six categories.</p>}
      </SettingsCard>

      <SettingsCard
        icon={<Megaphone />}
        title="Announcement bar"
        description="The strip above the store's header, for sales and shipping news."
        action={
          <Button size="sm" variant="outline" asChild>
            <Link to="/admin/pages">
              Edit
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        }
      >
        <div className={cn("overflow-hidden rounded-xl border", !settings.announcement_enabled && "opacity-55")}>
          <p className={cn("px-4 py-2 text-center text-sm font-medium", ANNOUNCEMENT_TONE_CLASS[settings.announcement_tone || "brand"])}>
            {settings.announcement_text?.trim() || "No message yet"}
          </p>
        </div>
        <p className="mt-2 text-[0.8rem] text-muted-foreground">{settings.announcement_enabled ? "Showing on every store page" : "Hidden from the store"}</p>
      </SettingsCard>

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={() => setCategories(data.categories)} label="Save categories" />}
    </div>
  )
}

/* ---------- Hero ---------- */

function HeroCard({ data, canEdit }: { data: Homepage; canEdit: boolean }) {
  const queryClient = useQueryClient()
  // The order on screen while a save is on its way; the saved order comes from the query
  const [pending, setPending] = useState<HeroProduct[] | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [replacing, setReplacing] = useState<HeroProduct | null>(null)
  const hero = pending ?? data.hero
  const shownCount = hero.filter((p) => p.shown).length

  /** Saves the new order at once; `base` is the order it was made from, so someone else's newer save isn't overwritten */
  const commit = async (next: HeroProduct[], base: HeroProduct[], message: string, undo = true) => {
    setPending(next)
    try {
      const { data: saved } = await saveHomepage({ hero: next.map((p) => p.id), base: base.map((p) => p.id) })
      queryClient.setQueryData(HOMEPAGE_KEY, saved)
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY })
      toast.success(message, undo ? { action: { label: "Undo", onClick: () => void commit(base, saved.hero, "Change undone", false) } } : undefined)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.data) {
        queryClient.setQueryData(HOMEPAGE_KEY, error.data as Homepage)
        toast.error(error.message)
      } else toast.error(errorMessage(error))
    } finally {
      setPending(null)
    }
  }

  const add = (product: HeroProduct) => {
    if (hero.length >= data.hero_max) return setReplacing(product)
    void commit([...hero, product], hero, `${product.title} added to the hero, at position ${hero.length + 1}`)
  }

  return (
    <SettingsCard
      icon={<Crown />}
      title="Hero"
      description="The big card at the top of the homepage. It rotates through these picks in this order; the first is the product of the week. New picks go to the end."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" asChild>
            <a href="/" target="_blank" rel="noreferrer">
              View homepage <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </Button>
          {canEdit && <AddProduct exclude={hero.map((p) => p.id)} onAdd={add} />}
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0">
          {hero.length ? (
            <ol className="divide-y overflow-hidden rounded-xl border" aria-busy={!!pending}>
              {hero.map((product, index) => (
                <li
                  key={product.id}
                  draggable={canEdit && hero.length > 1 && !pending}
                  onDragStart={() => setDragIndex(index)}
                  onDragEnd={() => setDragIndex(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (dragIndex !== null && dragIndex !== index) void commit(move(hero, dragIndex, index), hero, `${hero[dragIndex].title} moved to position ${index + 1}`)
                    setDragIndex(null)
                  }}
                  className={cn("px-3 py-2.5 sm:px-4", index === 0 && "bg-primary/[0.04] dark:bg-primary/10", dragIndex === index && "opacity-40")}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    {canEdit && hero.length > 1 && <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground/60 max-sm:hidden" aria-hidden />}
                    <span className="w-5 shrink-0 text-center font-price text-sm text-muted-foreground">{index + 1}</span>
                    <Thumb src={product.image} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {index === 0 ? (
                          <Chip tone="brand" icon={<Sparkles className="size-3" aria-hidden />}>
                            Product of the week
                          </Chip>
                        ) : null}
                        <Chip>{product.why}</Chip>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold">{product.title}</p>
                      <ProductFacts product={product} />
                    </div>
                    {canEdit && (
                      <div className="flex shrink-0 items-center">
                        <Button size="icon-sm" variant="ghost" className="max-sm:hidden" disabled={index === 0 || !!pending} onClick={() => void commit(move(hero, index, 0), hero, `${product.title} is now the product of the week`)} aria-label={`Move ${product.title} to the top`}>
                          <ArrowUpToLine className="size-3.5" aria-hidden />
                        </Button>
                        <Button size="icon-sm" variant="ghost" disabled={index === 0 || !!pending} onClick={() => void commit(move(hero, index, index - 1), hero, `${product.title} moved to position ${index}`)} aria-label={`Move ${product.title} up`}>
                          <ArrowUp className="size-3.5" aria-hidden />
                        </Button>
                        <Button size="icon-sm" variant="ghost" disabled={index === hero.length - 1 || !!pending} onClick={() => void commit(move(hero, index, index + 1), hero, `${product.title} moved to position ${index + 2}`)} aria-label={`Move ${product.title} down`}>
                          <ArrowDown className="size-3.5" aria-hidden />
                        </Button>
                        <Button size="icon-sm" variant="ghost" className="hover:text-destructive" disabled={!!pending} onClick={() => void commit(hero.filter((p) => p.id !== product.id), hero, `${product.title} removed from the hero`)} aria-label={`Remove ${product.title} from the hero`}>
                          <X className="size-3.5" aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                  {!product.shown && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning/10 px-2.5 py-1.5 sm:ml-[4.75rem]">
                      <p className="flex min-w-0 items-center gap-1.5 text-[0.8rem] font-medium text-warning-ink">
                        <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                        <span>Not on the homepage: {product.problems.join(" · ")}</span>
                      </p>
                      <Button size="sm" variant="outline" className="h-7 bg-card" asChild>
                        <Link to={editHref(product)}>
                          <Wrench className="size-3.5" aria-hidden /> Fix
                        </Link>
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="rounded-xl border border-dashed px-6 py-10 text-center">
              <p className="text-sm font-semibold">No hero picks</p>
              <p className="mt-1 text-sm text-muted-foreground">The homepage shows the biggest current deal, or the best seller, until you pick products.</p>
            </div>
          )}
          <p className="mt-3 flex items-center gap-2 text-[0.8rem] text-muted-foreground">
            {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
            {hero.length}/{data.hero_max} picked · {shownCount} on the homepage now
            {canEdit && hero.length > 1 && <span className="max-sm:hidden"> · drag a row to move it</span>}
          </p>
        </div>
        <HeroPreview picks={hero.filter((p) => p.shown)} />
      </div>
      <HeroReplaceDialog
        key={replacing?.id ?? "none"}
        open={!!replacing}
        adding={replacing?.title ?? ""}
        picks={hero}
        max={data.hero_max}
        onCancel={() => setReplacing(null)}
        onReplace={(id) => {
          const product = replacing!
          setReplacing(null)
          const gone = hero.find((p) => p.id === id)
          void commit([...hero.filter((p) => p.id !== id), product], hero, `${product.title} replaced ${gone?.title ?? "a pick"} in the hero`)
        }}
      />
    </SettingsCard>
  )
}

/** A small copy of the homepage's hero card, as customers see it now */
function HeroPreview({ picks }: { picks: HeroProduct[] }) {
  const first = picks[0]
  return (
    <div className="rounded-2xl bg-night p-3 text-white max-lg:max-w-xs">
      <p className="mb-2 text-[0.7rem] font-semibold tracking-wide text-white/60 uppercase">Preview</p>
      {first ? (
        <div className="rounded-xl bg-card p-2.5 text-card-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent/10 px-2 py-0.5 text-[0.65rem] font-semibold text-brand-accent-ink">
            <Flame className="size-3" aria-hidden /> Product of the week
          </span>
          <div className="mt-2 aspect-[16/10] overflow-hidden rounded-lg bg-muted">
            {first.image ? <img src={first.image} alt="" className="size-full object-cover" /> : null}
          </div>
          <p className="mt-2 line-clamp-2 text-[0.8rem] leading-snug font-semibold">{first.title}</p>
          <p className="mt-1 font-price text-sm">{formatPrice(Number(first.price))}</p>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-white/20 px-3 py-6 text-center text-[0.8rem] text-white/70">No pick can be shown: the homepage uses the biggest deal instead.</p>
      )}
      {picks.length > 1 && (
        <div className="mt-2.5 flex items-center justify-center gap-1" aria-label={`Rotates through ${picks.length} picks`}>
          {picks.map((p, i) => (
            <span key={p.id} className={cn("h-1 rounded-full", i === 0 ? "w-4 bg-white" : "w-1 bg-white/40")} />
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- Automatic sections ---------- */

const SECTION_ICONS: Record<string, ReactNode> = { deals: <Zap />, auction: <Gavel />, best_sellers: <TrendingUp /> }

function AutomaticSection({ section }: { section: HomeSection }) {
  return (
    <SettingsCard icon={SECTION_ICONS[section.key] ?? <LayoutGrid />} title={section.title} description={`Automatic: ${section.rule} You can't reorder this list.`}>
      {section.items.length ? (
        <ol className="divide-y overflow-hidden rounded-xl border">
          {section.items.map((product) => (
            <li key={product.id} className="flex items-center gap-3 px-3 py-2 sm:px-4">
              <span className="w-5 shrink-0 text-center font-price text-sm text-muted-foreground">{product.position}</span>
              <Thumb src={product.image} />
              <div className="min-w-0 flex-1">
                <Link to={editHref(product)} className="block truncate text-sm font-semibold hover:text-primary">
                  {product.title}
                </Link>
                <ProductFacts product={product} />
              </div>
              <Chip className="max-sm:hidden">{product.why}</Chip>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">Nothing here right now, so the homepage leaves this section out.</p>
      )}
      {section.more > 0 && <p className="mt-2 text-[0.8rem] text-muted-foreground">And {section.more} more on the homepage.</p>}
    </SettingsCard>
  )
}

/* ---------- Bits ---------- */

function ProductFacts({ product }: { product: HomeProduct }) {
  const soldOut = product.track_stock && product.stock < 1
  return (
    <p className="truncate text-[0.8rem] text-muted-foreground">
      <span className="font-price">{formatPrice(Number(product.price))}</span>
      {product.category ? ` · ${product.category}` : ""}
      {soldOut ? <span className="font-medium text-warning-ink"> · Sold out</span> : product.track_stock ? ` · ${product.stock} in stock` : ""}
      {!product.published ? " · Hidden" : ""}
    </p>
  )
}

function Chip({ children, icon, tone, className }: { children: ReactNode; icon?: ReactNode; tone?: "brand"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap",
        tone === "brand" ? "bg-brand-gradient text-white" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : <ImageIcon className="size-4 text-muted-foreground" aria-hidden />}
    </span>
  )
}

const toHero = (row: ProductRow): HeroProduct => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  status: row.status,
  type: row.product_type,
  price: row.price,
  starting_price: row.price,
  stock: row.stock,
  track_stock: row.stock_tracked,
  published: row.is_published,
  category: row.category?.name ?? null,
  image: row.thumbnail,
  position: 0,
  why: "Picked by you",
  problems: [],
  shown: true,
})

function AddProduct({ exclude, onAdd }: { exclude: number[]; onAdd: (product: HeroProduct) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const term = useDebounced(search.trim(), 250)
  const results = useQuery({
    queryKey: ["admin", "hero-search", term],
    queryFn: ({ signal }) => listProducts({ search: term, status: "Sale", limit: 8, offset: 0, order_by: "title", order: "asc" }, signal),
    enabled: open,
  })
  const rows = (results.data?.data ?? []).filter((row) => !exclude.includes(row.id))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          <Plus className="size-3.5" aria-hidden />
          Add product
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products and coins for sale"
            aria-label="Search products and coins for sale"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </div>
        <ul className="max-h-80 overflow-y-auto p-1" aria-busy={results.isFetching}>
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={() => {
                  onAdd(toHero(row))
                  setOpen(false)
                  setSearch("")
                }}
              >
                <Thumb src={row.thumbnail} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{row.title}</span>
                  <span className="block truncate text-[0.8rem] text-muted-foreground">
                    <span className="font-price">{formatPrice(Number(row.price))}</span>
                    {row.stock_tracked ? ` · ${row.stock} in stock` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {!rows.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{results.isFetching ? "Searching…" : "No products found"}</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
