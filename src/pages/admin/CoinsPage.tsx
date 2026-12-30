import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { BadgePercent, Coins, DollarSign, ExternalLink, Eye, EyeOff, Gavel, ImageOff, Loader2, MoreHorizontal, Pencil, Plus, ShoppingBag, SlidersHorizontal, Star, StarOff, Tag, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { HomepageBadge, HomepageButton } from "@/components/admin/catalogue/HomepageBits"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { DataTable } from "@/components/admin/DataTable"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { StatusTabs } from "@/components/admin/StatusTabs"
import { AddToAuctionDialog } from "@/components/admin/catalogue/AddToAuctionDialog"
import { BuyNowDialog } from "@/components/admin/catalogue/BuyNowDialog"
import { DiscountDialog } from "@/components/admin/catalogue/DiscountDialog"
import { InlineNumber } from "@/components/admin/catalogue/InlineNumber"
import { FilterField, PlainFact, PriceInput, selectClass } from "@/components/admin/catalogue/ListBits"
import { ProductBulkDialog, type BulkMode } from "@/components/admin/catalogue/ProductBulkDialog"
import { ProductFormSheet } from "@/components/admin/catalogue/ProductFormSheet"
import { ProductStatePill } from "@/components/admin/catalogue/ProductStatePill"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { AUCTIONS_KEY, listAuctions } from "@/lib/admin/auctions"
import {
  HOMEPAGE_FILTER_OPTIONS,
  CATEGORIES_KEY,
  PRODUCTS_KEY,
  bulkUpdateProducts,
  coinCategoryIds,
  deleteProducts,
  listCategories,
  listCountries,
  listProducts,
  listTagOptions,
  saveCategory,
  saveProduct,
  type BulkChange,
  type ProductRow,
} from "@/lib/admin/catalogue"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<ProductRow>()
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

/** The tabs above the list, and what each asks the API for (?view=) */
const VIEW_WORDS: Record<string, string> = {
  "buy-now": " to buy now",
  auction: " in an auction",
  waiting: " waiting for an auction",
  sold: " sold",
  hidden: " hidden from the store",
}
const VIEWS: { key: string; label: string; query: Record<string, string> }[] = [
  { key: "", label: "All", query: {} },
  { key: "buy-now", label: "Buy It Now", query: { state: "For sale,Out of stock,On hold,Returned" } },
  { key: "auction", label: "In auction", query: { auction_state: "placed" } },
  { key: "waiting", label: "Waiting", query: { auction_state: "waiting" } },
  { key: "sold", label: "Sold", query: { state: "Sold" } },
  { key: "hidden", label: "Hidden", query: { state: "Hidden" } },
]

const placed = (p: ProductRow) => p.status === "Auction" && !!p.auction && p.auction.status !== "Ended"
const waiting = (p: ProductRow) => p.status === "Auction" && !placed(p)
const canAdd = (p: ProductRow) => p.state === "For sale" || (waiting(p) && p.is_published)
const canTakeOut = (p: ProductRow) => p.status === "Auction" && !(placed(p) && p.auction?.status === "Live")

/** Where a coin is being sold, in a few words */
function auctionNote(p: ProductRow) {
  if (placed(p)) return `${p.auction?.status === "Live" ? "Live in" : "In"} ${p.auction?.title}`
  if (p.auction_queue && p.status === "Auction") return "Waits for the next automatic auction"
  if (waiting(p)) return p.auction ? `Didn't sell in ${p.auction.title}` : "Not in an auction yet"
  return null
}
const facts = (p: ProductRow) => [p.year, p.country?.name, p.metal, p.weight ? `${p.weight} g` : null].filter(Boolean).join(" · ")

/** Coins: the products of the coin categories, with their year, country and weight, and one tap into an auction. */
export default function CoinsPage() {
  usePageMeta({ title: "Coins", noindex: true })
  const params = useTableParams({ defaultSort: "-updated_at" })
  const navigate = useNavigate()
  const location = useLocation()
  const { productId } = useParams()
  const canCreate = useCan(P.createProduct)
  const canEdit = useCan(P.updateProduct)
  const canDelete = useCan(P.deleteProduct)
  const canAuction = useCan(P.updateAuction)
  const canMakeCategory = useCan(P.createCategory)
  const [deleting, setDeleting] = useState<ProductRow[] | null>(null)
  const [bulk, setBulk] = useState<{ mode: BulkMode; rows: ProductRow[]; clear: () => void } | null>(null)
  const [auctioning, setAuctioning] = useState<{ rows: ProductRow[]; clear?: () => void } | null>(null)
  const [selling, setSelling] = useState<{ rows: ProductRow[]; clear?: () => void } | null>(null)
  const [discounting, setDiscounting] = useState<{ rows: ProductRow[]; clear?: () => void } | null>(null)

  const editing = productId === "new" ? "new" : productId && /^\d+$/.test(productId) ? Number(productId) : null
  const openCoin = (id: number | "new") => navigate(`/admin/coins/${id}${location.search}`)
  const closeCoin = (saved?: boolean) => navigate(`/admin/coins${location.search}`, { state: saved ? { saved: true } : null })

  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal) })
  const tags = useQuery({ queryKey: ["admin", "tags", "options"], queryFn: ({ signal }) => listTagOptions(signal) })
  const coinIds = coinCategoryIds(categories.data ?? [])
  const noCategory = categories.isSuccess && !coinIds.length

  const view = VIEWS.find((v) => v.key === (params.filters.view ?? "")) ?? VIEWS[0]
  const query = { ...Object.fromEntries(Object.entries(params.query).filter(([key]) => key !== "view")), ...view.query, category: coinIds.join(",") }
  const result = useQuery({
    queryKey: [...PRODUCTS_KEY, "coins", query],
    queryFn: ({ signal }) => listProducts(query, signal),
    placeholderData: keepPreviousData,
    enabled: coinIds.length > 0,
  })

  // Press "n" anywhere on the page (outside a field or dialog) to add a coin
  const canAddCoin = canCreate && coinIds.length > 0
  useEffect(() => {
    if (!canAddCoin) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]")) return
      e.preventDefault()
      navigate(`/admin/coins/new${window.location.search}`)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [canAddCoin, navigate])

  const quickSave = useAdminMutation(({ id, body }: { id: number; body: Record<string, unknown> }) => saveProduct(id, body), { invalidate: [PRODUCTS_KEY] })
  const applyBulk = useAdminMutation(({ ids, change }: { ids: number[]; change: BulkChange }) => bulkUpdateProducts(ids, change), { invalidate: [PRODUCTS_KEY] })
  const remove = useForceDelete({ run: deleteProducts, noun: { one: "coin", many: "coins" }, invalidate: [PRODUCTS_KEY] })
  const makeCategory = useAdminMutation(
    () => {
      const body = new FormData()
      Object.entries({ name: "Coins", icon: "Coins", product_type: "Physical", status: "Active" }).forEach(([key, value]) => body.append(key, value))
      return saveCategory(null, body)
    },
    { invalidate: [CATEGORIES_KEY] },
  )

  const rowMenu = (p: ProductRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.title}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {canEdit && (
          <DropdownMenuItem onSelect={() => openCoin(p.id)}>
            <Pencil aria-hidden /> Edit
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to={`/product/${p.slug}`} target="_blank">
            <ExternalLink aria-hidden /> View in store
          </Link>
        </DropdownMenuItem>
        {canAuction && canAdd(p) && (
          <DropdownMenuItem onSelect={() => setAuctioning({ rows: [p] })}>
            <Gavel aria-hidden /> Add to auction
          </DropdownMenuItem>
        )}
        {canAuction && canTakeOut(p) && (
          <DropdownMenuItem onSelect={() => setSelling({ rows: [p] })}>
            <ShoppingBag aria-hidden /> Move to Buy It Now
          </DropdownMenuItem>
        )}
        {canEdit && (
          <>
            {p.state === "For sale" && (
              <>
                <DropdownMenuItem onSelect={() => setDiscounting({ rows: [p] })}>
                  <BadgePercent aria-hidden /> {p.discount ? "Change the discount" : "Give a discount"}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => quickSave.mutate({ id: p.id, body: { show_in_hero: !p.show_in_hero } })}>
                  {p.show_in_hero ? <StarOff aria-hidden /> : <Star aria-hidden />} {p.show_in_hero ? "Take off the homepage top" : "Show at the homepage top"}
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem onSelect={() => applyBulk.mutate({ ids: [p.id], change: { is_published: !p.is_published } })}>
              {p.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {p.is_published ? "Hide from store" : "Show on store"}
            </DropdownMenuItem>
          </>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([p])}>
              <Trash2 aria-hidden /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const picture = (p: ProductRow, className: string) =>
    p.thumbnail ? (
      <img src={p.thumbnail} alt="" loading="lazy" className={cn("shrink-0 border bg-muted object-cover", className)} />
    ) : (
      <span className={cn("grid shrink-0 place-items-center border bg-muted text-muted-foreground", className)}>
        <ImageOff className="size-4" aria-hidden />
      </span>
    )

  const price = (p: ProductRow) => (
    <span className="whitespace-nowrap">
      <span className="font-semibold tabular-nums">{formatPrice(Number(p.price))}</span>
      {p.on_sale && <s className="ml-1.5 text-xs text-muted-foreground tabular-nums">{formatPrice(Number(p.starting_price))}</s>}
    </span>
  )

  const columns = [
    col.accessor("title", {
      header: "Coin",
      meta: { label: "Coin" },
      cell: ({ row: { original: p } }) => (
        <div className="flex min-w-56 items-center gap-3">
          {picture(p, "size-11 rounded-full")}
          <div className="min-w-0">
            <p className="flex items-center gap-2">
              <span className="line-clamp-1 font-semibold">{p.title}</span>
              <HomepageBadge position={p.hero_position} />
            </p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{p.metal || p.sku || p.category?.name}</p>
          </div>
        </div>
      ),
    }),
    col.accessor("year", { header: "Year", meta: { label: "Year" }, cell: ({ getValue }) => <span className="tabular-nums">{getValue() ?? "–"}</span> }),
    col.accessor((p) => p.country?.name ?? "", { id: "country", header: "Country", enableSorting: false, meta: { label: "Country" }, cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() || "–"}</span> }),
    col.accessor("starting_price", {
      header: "Price",
      meta: { label: "Price", exportValue: (p) => p.price },
      cell: ({ row: { original: p } }) => (
        <InlineNumber
          value={p.starting_price}
          display={price(p)}
          label={`Price of ${p.title}`}
          disabled={!canEdit || p.state === "In auction" || p.state === "Sold"}
          onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { starting_price: v } })}
        />
      ),
    }),
    col.accessor("weight", { header: "Weight", meta: { label: "Weight (g)" }, cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{getValue() ? `${getValue()} g` : "–"}</span> }),
    col.accessor("state", { header: "Status", enableSorting: false, meta: { label: "Status" }, cell: ({ getValue }) => <ProductStatePill state={getValue()} /> }),
    col.accessor((p) => p.auction?.title ?? "", {
      id: "auction",
      header: "Auction",
      enableSorting: false,
      meta: { label: "Auction", alsoExport: [{ header: "Times in an auction", value: (p) => p.auctions_attended }] },
      cell: ({ row: { original: p } }) => {
        const note = auctionNote(p) ?? (p.auction ? `Was in ${p.auction.title}` : null)
        return (
          <div className="flex max-w-56 flex-col items-start gap-1">
            {canAuction && canAdd(p) && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation()
                  setAuctioning({ rows: [p] })
                }}
              >
                <Gavel data-icon="inline-start" /> Add to auction
              </Button>
            )}
            {note && <span className="line-clamp-2 text-xs text-muted-foreground">{note}</span>}
            {p.auctions_attended > 1 && <span className="text-xs text-muted-foreground">{p.auctions_attended} auctions so far</span>}
            {!canAdd(p) && !note && "–"}
          </div>
        )
      },
    }),
    col.accessor((p) => p.tag?.name ?? "", { id: "tag", header: "Tag", enableSorting: false, meta: { label: "Tag" }, cell: ({ getValue }) => getValue() || "–" }),
    col.accessor((p) => p.discount ?? "", {
      id: "discount",
      header: "Discount",
      enableSorting: false,
      meta: { label: "Discount (%)", alsoExport: [{ header: "Discount until", value: (p) => p.discount_end_date }] },
      cell: ({ row: { original: p } }) =>
        p.discount ? (
          <span className="whitespace-nowrap">
            {p.discount}%{p.discount_end_date && <span className="block text-xs text-muted-foreground">until {dateFmt.format(parseApiDate(p.discount_end_date))}</span>}
          </span>
        ) : (
          "–"
        ),
    }),
    col.accessor("updated_at", {
      header: "Updated",
      meta: { label: "Updated" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => rowMenu(row.original),
    }),
  ]

  const total = result.data?.count ?? 0

  /** Phones: price and the next thing to do are buttons on the card */
  const card = (p: ProductRow) => {
    const locked = p.state === "In auction" || p.state === "Sold"
    const note = auctionNote(p)
    return (
      <>
        <div className="flex items-start gap-3">
          {picture(p, "size-16 rounded-full")}
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 leading-snug font-semibold">{p.title}</p>
            <HomepageBadge position={p.hero_position} />
            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{facts(p) || "No year or country yet"}</p>
            <div className="mt-1.5">
              <ProductStatePill state={p.state} />
            </div>
          </div>
          <div className="-mt-1.5 -mr-2">{rowMenu(p)}</div>
        </div>
        {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
        <div className="mt-3 grid grid-cols-2 items-stretch gap-2">
          {canEdit && !locked ? (
            <InlineNumber
              field={{ name: p.on_sale ? "Price before the sale" : "Price" }}
              value={p.starting_price}
              display={<span className="font-price text-lg">{formatPrice(Number(p.starting_price))}</span>}
              label={`Price of ${p.title}`}
              onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { starting_price: v } })}
            />
          ) : (
            <PlainFact name={p.state === "In auction" ? "Starting bid" : "Price"}>{formatPrice(Number(p.price))}</PlainFact>
          )}
          {canAuction && canAdd(p) ? (
            <Button
              variant="outline"
              data-guide={G.coinToAuction}
              className="h-full min-h-12 rounded-xl border-primary/40 text-primary"
              onClick={(e) => {
                e.stopPropagation()
                setAuctioning({ rows: [p] })
              }}
            >
              <Gavel data-icon="inline-start" /> Add to auction
            </Button>
          ) : canAuction && canTakeOut(p) ? (
            <Button
              variant="outline"
              className="h-full min-h-12 rounded-xl"
              onClick={(e) => {
                e.stopPropagation()
                setSelling({ rows: [p] })
              }}
            >
              <ShoppingBag data-icon="inline-start" /> Buy It Now
            </Button>
          ) : (
            <PlainFact name="In auctions">{p.auctions_attended === 1 ? "1 time" : `${p.auctions_attended} times`}</PlainFact>
          )}
        </div>
        {p.on_sale && <p className="mt-2 text-xs text-muted-foreground">On sale: customers pay {formatPrice(Number(p.price))} now.</p>}
      </>
    )
  }

  const addButton = (
    <PermissionGate permission={P.createProduct} fallback={null}>
      <Button size="xl" variant="gradient" data-guide={G.addCoin} disabled={!coinIds.length} onClick={() => openCoin("new")}>
        <Plus data-icon="inline-start" /> Add coin
      </Button>
    </PermissionGate>
  )

  if (noCategory)
    return (
      <>
        <AdminPageHeader title="Coins" description="Coins have their own list, photos of both sides and a spinning view." />
        <div className="rounded-2xl border bg-card px-6 py-12 text-center shadow-soft">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
            <Coins className="size-6" aria-hidden />
          </span>
          <p className="mt-3 font-heading text-base font-bold">There's no Coins category yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">Coins need their own category in the store. Make it with one press, then add your first coin.</p>
          {canMakeCategory && (
            <Button size="xl" className="mt-4" disabled={makeCategory.isPending} onClick={() => makeCategory.mutate(undefined)}>
              {makeCategory.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus data-icon="inline-start" />} Make the Coins category
            </Button>
          )}
        </div>
      </>
    )

  return (
    <>
      <AdminPageHeader
        title="Coins"
        description={
          <>
            {total} {total === 1 ? "coin" : "coins"}
            {VIEW_WORDS[view.key]}.{canCreate && <span className="max-sm:hidden"> Press N to add one.</span>}
          </>
        }
        actions={
          <>
            <HomepageButton />
            {addButton}
          </>
        }
      />
      <StatusTabs label="Coins" tabs={VIEWS} value={view.key} onChange={(key) => params.setFilters({ view: key || null })} />
      <DataTable
        id="coins"
        columns={columns}
        rows={result.data?.data}
        count={total}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error ?? categories.error}
        onRetry={() => void (categories.error ? categories.refetch() : result.refetch())}
        params={params}
        getRowId={(p) => String(p.id)}
        searchPlaceholder="Search title, year or weight"
        mobileCard={card}
        tabFilter="view"
        onRowClick={canEdit ? (p) => openCoin(p.id) : undefined}
        exportRows={async () => (await listProducts({ ...query, limit: 1000, offset: 0 })).data}
        filters={<CoinFilters params={params} tags={tags.data ?? []} />}
        bulkActions={
          canEdit || canDelete || canAuction
            ? (selected, clear) => {
                const ids = selected.map((p) => p.id)
                const button = "bg-card"
                return (
                  <>
                    {canAuction && (
                      <>
                        <Button size="sm" onClick={() => setAuctioning({ rows: selected, clear })} disabled={!selected.every(canAdd)} title={selected.every(canAdd) ? undefined : "Some of these are already in an auction, sold or hidden"}>
                          <Gavel data-icon="inline-start" /> Add to auction
                        </Button>
                        {selected.every(canTakeOut) && (
                          <Button size="sm" variant="outline" className={button} onClick={() => setSelling({ rows: selected, clear })}>
                            <ShoppingBag data-icon="inline-start" /> Buy It Now
                          </Button>
                        )}
                      </>
                    )}
                    {canEdit && (
                      <>
                        {selected.every((p) => p.status === "Sale") && (
                          <Button size="sm" variant="outline" className={button} onClick={() => setDiscounting({ rows: selected, clear })}>
                            <BadgePercent data-icon="inline-start" /> Discount
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className={button} onClick={() => setBulk({ mode: "price", rows: selected, clear })}>
                          <DollarSign data-icon="inline-start" /> Price
                        </Button>
                        <Button size="sm" variant="outline" className={button} onClick={() => setBulk({ mode: "tag", rows: selected, clear })}>
                          <Tag data-icon="inline-start" /> Tag
                        </Button>
                        <Button size="sm" variant="outline" className={button} onClick={() => applyBulk.mutate({ ids, change: { is_published: true } }, { onSuccess: clear })}>
                          <Eye data-icon="inline-start" /> Show
                        </Button>
                        <Button size="sm" variant="outline" className={button} onClick={() => applyBulk.mutate({ ids, change: { is_published: false } }, { onSuccess: clear })}>
                          <EyeOff data-icon="inline-start" /> Hide
                        </Button>
                      </>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(selected)}>
                        <Trash2 data-icon="inline-start" /> Delete
                      </Button>
                    )}
                  </>
                )
              }
            : undefined
        }
        empty={{
          icon: <Coins className="size-6" aria-hidden />,
          title: "No coins yet",
          text: "Add your first coin: a front photo, a title and a price is all it takes.",
          action: addButton,
        }}
      />

      <ProductFormSheet coins productId={editing} onClose={closeCoin} />
      <AddToAuctionDialog products={auctioning?.rows ?? null} onClose={() => setAuctioning(null)} onDone={auctioning?.clear} />
      <BuyNowDialog products={selling?.rows ?? null} onClose={() => setSelling(null)} onDone={selling?.clear} />
      <DiscountDialog products={discounting?.rows ?? null} onClose={() => setDiscounting(null)} onDone={discounting?.clear} />
      <ProductBulkDialog
        mode={bulk?.mode ?? null}
        count={bulk?.rows.length ?? 0}
        categories={categories.data ?? []}
        tags={tags.data ?? []}
        onClose={() => setBulk(null)}
        onApply={(change) => applyBulk.mutateAsync({ ids: bulk?.rows.map((p) => p.id) ?? [], change }, { onSuccess: () => bulk?.clear() })}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} coins?` : `Delete “${deleting?.[0]?.title ?? ""}”?`}
        description="They're removed from the store and the admin lists. Past orders keep showing them. If any can't be deleted normally, you'll see why and can choose."
        onConfirm={() => remove.start(deleting?.map((p) => p.id) ?? [])}
      />
      {remove.dialog}
    </>
  )
}

const MORE_FILTERS = ["min_year", "max_year", "min", "max", "tag", "auction", "stock_level", "show_in_hero"]
const YEAR = /^\d{1,4}$/

function CoinFilters({ params, tags }: { params: TableParams; tags: { id: number; name: string }[] }) {
  const f = params.filters
  const canReadAuctions = useCan(P.readAuction)
  const countries = useQuery({ queryKey: ["admin", "countries"], queryFn: ({ signal }) => listCountries(signal), staleTime: Infinity })
  const auctions = useQuery({
    queryKey: [...AUCTIONS_KEY, "names"],
    queryFn: async ({ signal }) => (await listAuctions({ limit: 100, offset: 0, order: "desc", order_by: "start_date" }, signal)).data,
    enabled: canReadAuctions,
  })
  const extra = MORE_FILTERS.filter((k) => f[k]).length
  const picker = (key: string, label: string, any: string, options: { value: string; name: string }[], className?: string) => (
    <select value={f[key] ?? ""} onChange={(e) => params.setFilter(key, e.target.value || null)} aria-label={label} className={cn(selectClass, className)}>
      <option value="">{any}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.name}
        </option>
      ))}
    </select>
  )
  const named = (list: { id: number; name: string }[]) => list.map((x) => ({ value: String(x.id), name: x.name }))
  return (
    <>
      {picker("country", "Country", "All countries", named(countries.data ?? []), "sm:max-w-56")}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className={cn("h-10 rounded-xl bg-card", extra && "border-primary text-primary")}>
            <SlidersHorizontal data-icon="inline-start" /> More filters{extra ? ` (${extra})` : ""}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-(--radix-popover-content-available-height) w-80 space-y-4 overflow-y-auto p-4">
          <FilterField label="Year">
            <div className="flex items-center gap-2">
              <PriceInput label="Earliest year" placeholder="From" value={f.min_year ?? ""} pattern={YEAR} onCommit={(v) => params.setFilter("min_year", v || null)} />
              <span className="text-muted-foreground">to</span>
              <PriceInput label="Latest year" placeholder="To" value={f.max_year ?? ""} pattern={YEAR} onCommit={(v) => params.setFilter("max_year", v || null)} />
            </div>
          </FilterField>
          <FilterField label="Price (USD)">
            <div className="flex items-center gap-2">
              <PriceInput label="Lowest price" placeholder="Min" value={f.min ?? ""} onCommit={(v) => params.setFilter("min", v || null)} />
              <span className="text-muted-foreground">to</span>
              <PriceInput label="Highest price" placeholder="Max" value={f.max ?? ""} onCommit={(v) => params.setFilter("max", v || null)} />
            </div>
          </FilterField>
          <FilterField label="Tag">{picker("tag", "Tag", "Any tag", named(tags), "w-full")}</FilterField>
          {canReadAuctions && <FilterField label="Auction">{picker("auction", "Auction", "Any auction", named((auctions.data ?? []).map((a) => ({ id: a.id, name: a.title }))), "w-full")}</FilterField>}
          <FilterField label="Stock">
            {picker("stock_level", "Stock", "Any stock", [{ value: "low", name: "Low (1 to 5 left)" }, { value: "out", name: "Out of stock" }, { value: "in", name: "More than 5, or not counted" }], "w-full")}
          </FilterField>
          <FilterField label="Homepage">{picker("show_in_hero", "Homepage", "On the homepage or not", HOMEPAGE_FILTER_OPTIONS, "w-full")}</FilterField>
          {extra > 0 && (
            <Button variant="ghost" size="sm" className="text-primary" onClick={() => params.setFilters(Object.fromEntries(MORE_FILTERS.map((k) => [k, null])))}>
              Clear these filters
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </>
  )
}
