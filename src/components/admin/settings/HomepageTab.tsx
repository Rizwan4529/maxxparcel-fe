import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowDown, ArrowRight, ArrowUp, Crown, ImageIcon, LayoutGrid, Megaphone, Plus, Search, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { SaveBar, SettingsCard, TabLoading } from "@/components/admin/settings/SettingsKit"
import { useDebounced } from "@/hooks/use-debounced"
import { listProducts, type ProductRow } from "@/lib/admin/catalogue"
import { ANNOUNCEMENT_TONE_CLASS } from "@/lib/content"
import { useAdminMutation } from "@/lib/admin/query"
import { HOMEPAGE_KEY, getHomepage, saveHomepage, type BusinessSettings, type HeroProduct, type HomeCategory, type Homepage } from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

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
  return <HomepageEditor key={homepage.dataUpdatedAt} data={homepage.data} settings={settings} canEdit={canEdit} />
}

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function HomepageEditor({ data, settings, canEdit }: { data: Homepage; settings: BusinessSettings; canEdit: boolean }) {
  const [hero, setHero] = useState<HeroProduct[]>(data.hero)
  const [categories, setCategories] = useState<HomeCategory[]>(data.categories)
  const save = useAdminMutation(() => saveHomepage({ hero: hero.map((p) => p.id), categories: categories.map((c) => ({ id: c.id, is_featured: c.is_featured })) }), {
    invalidate: [HOMEPAGE_KEY],
  })
  const dirty =
    JSON.stringify(hero.map((p) => p.id)) !== JSON.stringify(data.hero.map((p) => p.id)) ||
    JSON.stringify(categories.map((c) => [c.id, c.is_featured])) !== JSON.stringify(data.categories.map((c) => [c.id, c.is_featured]))
  const featuredCount = categories.filter((c) => c.is_featured).length
  const discard = () => {
    setHero(data.hero)
    setCategories(data.categories)
  }

  return (
    <div className="space-y-5">
      <SettingsCard
        icon={<Crown />}
        title="Hero products"
        description="The big card at the top of the homepage. The first one is the product of the week; the rest take over when it sells out."
        action={canEdit && hero.length < data.hero_max ? <AddProduct exclude={hero.map((p) => p.id)} onAdd={(p) => setHero((list) => [...list, p])} /> : undefined}
      >
        {hero.length ? (
          <ol className="divide-y overflow-hidden rounded-xl border">
            {hero.map((product, index) => {
              const soldOut = product.track_stock && product.stock < 1
              return (
                <li key={product.id} className={cn("flex items-center gap-3 px-3 py-2.5 sm:px-4", index === 0 && "bg-primary/[0.04] dark:bg-primary/10")}>
                  <span className="w-5 shrink-0 text-center font-price text-sm text-muted-foreground max-sm:hidden">{index + 1}</span>
                  <Thumb src={product.image} />
                  <div className="min-w-0 flex-1">
                    {index === 0 && (
                      <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-brand-gradient px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap text-white">
                        <Sparkles className="size-3" aria-hidden />
                        Product of the week
                      </span>
                    )}
                    <p className="truncate text-sm font-semibold">{product.title}</p>
                    <p className="truncate text-[0.8rem] text-muted-foreground">
                      <span className="font-price">{formatPrice(Number(product.price))}</span>
                      {product.category ? ` · ${product.category}` : ""}
                      {soldOut ? <span className="font-medium text-warning-ink"> · Sold out, skipped</span> : product.track_stock ? ` · ${product.stock} in stock` : ""}
                    </p>
                  </div>
                  {canEdit && (
                    <OrderButtons
                      label={product.title}
                      first={index === 0}
                      last={index === hero.length - 1}
                      onUp={() => setHero((list) => move(list, index, index - 1))}
                      onDown={() => setHero((list) => move(list, index, index + 1))}
                      onRemove={() => setHero((list) => list.filter((p) => p.id !== product.id))}
                    />
                  )}
                </li>
              )
            })}
          </ol>
        ) : (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <p className="text-sm font-semibold">No hero picks</p>
            <p className="mt-1 text-sm text-muted-foreground">The homepage shows the biggest current deal, or the best seller, until you pick products.</p>
          </div>
        )}
        <p className="mt-3 text-[0.8rem] text-muted-foreground">
          Up to {data.hero_max} products. Only products for sale and in stock are shown.
        </p>
      </SettingsCard>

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
                <OrderButtons
                  label={category.name}
                  first={index === 0}
                  last={index === categories.length - 1}
                  onUp={() => setCategories((list) => move(list, index, index - 1))}
                  onDown={() => setCategories((list) => move(list, index, index + 1))}
                />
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

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={discard} label="Save homepage" />}
    </div>
  )
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : <ImageIcon className="size-4 text-muted-foreground" aria-hidden />}
    </span>
  )
}

function OrderButtons({ label, first, last, onUp, onDown, onRemove }: { label: string; first: boolean; last: boolean; onUp: () => void; onDown: () => void; onRemove?: () => void }) {
  return (
    <div className="flex shrink-0 items-center">
      <Button size="icon-sm" variant="ghost" onClick={onUp} disabled={first} aria-label={`Move ${label} up`}>
        <ArrowUp className="size-3.5" aria-hidden />
      </Button>
      <Button size="icon-sm" variant="ghost" onClick={onDown} disabled={last} aria-label={`Move ${label} down`}>
        <ArrowDown className="size-3.5" aria-hidden />
      </Button>
      {onRemove && (
        <Button size="icon-sm" variant="ghost" className="hover:text-destructive" onClick={onRemove} aria-label={`Remove ${label} from the hero`}>
          <X className="size-3.5" aria-hidden />
        </Button>
      )}
    </div>
  )
}

const toHero = (row: ProductRow): HeroProduct => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  status: row.status,
  type: row.product_type,
  price: row.price,
  stock: row.stock,
  track_stock: row.stock_tracked,
  category: row.category?.name ?? null,
  image: row.thumbnail,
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
            placeholder="Search products for sale"
            aria-label="Search products for sale"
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
