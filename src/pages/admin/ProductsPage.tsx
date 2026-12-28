import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ExternalLink, Eye, EyeOff, FolderInput, ImageOff, MoreHorizontal, Package, Pencil, Plus, SlidersHorizontal, Tag, Trash2, DollarSign } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { InlineNumber } from "@/components/admin/catalogue/InlineNumber"
import { ProductBulkDialog, type BulkMode } from "@/components/admin/catalogue/ProductBulkDialog"
import { ProductFormSheet } from "@/components/admin/catalogue/ProductFormSheet"
import { ProductStatePill } from "@/components/admin/catalogue/ProductStatePill"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  CATEGORIES_KEY,
  PRODUCTS_KEY,
  PRODUCT_STATES,
  PRODUCT_TYPES,
  bulkUpdateProducts,
  categoryTree,
  deleteProducts,
  listCategories,
  listProducts,
  listTagOptions,
  saveProduct,
  type BulkChange,
  type Category,
  type ProductRow,
  type TagRef,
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
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"

/** Products: the whole catalogue (shop items and auction lots) with filters, quick edits and bulk changes. */
export default function ProductsPage() {
  usePageMeta({ title: "Products", noindex: true })
  const params = useTableParams({ defaultSort: "-updated_at" })
  const navigate = useNavigate()
  const location = useLocation()
  const { productId } = useParams()
  const canCreate = useCan(P.createProduct)
  const canEdit = useCan(P.updateProduct)
  const canDelete = useCan(P.deleteProduct)
  const [deleting, setDeleting] = useState<ProductRow[] | null>(null)
  const [bulk, setBulk] = useState<{ mode: BulkMode; rows: ProductRow[]; clear: () => void } | null>(null)

  const editing = productId === "new" ? "new" : productId && /^\d+$/.test(productId) ? Number(productId) : null
  const openProduct = (id: number | "new") => navigate(`/admin/products/${id}${location.search}`)
  const closeProduct = (saved?: boolean) => navigate(`/admin/products${location.search}`, { state: saved ? { saved: true } : null })

  const result = useQuery({
    queryKey: [...PRODUCTS_KEY, params.query],
    queryFn: ({ signal }) => listProducts(params.query, signal),
    placeholderData: keepPreviousData,
  })
  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal) })
  const tags = useQuery({ queryKey: ["admin", "tags", "options"], queryFn: ({ signal }) => listTagOptions(signal) })

  // Press "n" anywhere on the page (outside a field or dialog) to add a product
  useEffect(() => {
    if (!canCreate) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]")) return
      e.preventDefault()
      navigate(`/admin/products/new${window.location.search}`)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [canCreate, navigate])

  const quickSave = useAdminMutation(({ id, body }: { id: number; body: Record<string, unknown> }) => saveProduct(id, body), { invalidate: [PRODUCTS_KEY] })
  const applyBulk = useAdminMutation(({ ids, change }: { ids: number[]; change: BulkChange }) => bulkUpdateProducts(ids, change), { invalidate: [PRODUCTS_KEY] })
  const remove = useAdminMutation((ids: number[]) => deleteProducts(ids), { invalidate: [PRODUCTS_KEY] })

  const rowMenu = (p: ProductRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.title}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {canEdit && (
          <DropdownMenuItem onSelect={() => openProduct(p.id)}>
            <Pencil aria-hidden /> Edit
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to={`/product/${p.slug}`} target="_blank">
            <ExternalLink aria-hidden /> View in store
          </Link>
        </DropdownMenuItem>
        {canEdit && (
          <DropdownMenuItem onSelect={() => applyBulk.mutate({ ids: [p.id], change: { is_published: !p.is_published } })}>
            {p.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {p.is_published ? "Hide from store" : "Show on store"}
          </DropdownMenuItem>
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

  const columns = [
    col.accessor("title", {
      header: "Product",
      meta: { label: "Product" },
      cell: ({ row }) => {
        const p = row.original
        return (
          <div className="flex min-w-56 items-center gap-3">
            {p.thumbnail ? (
              <img src={p.thumbnail} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
                <ImageOff className="size-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <p className="line-clamp-1 font-semibold">{p.title}</p>
              <p className="line-clamp-1 text-xs text-muted-foreground">{[p.brand, p.sku].filter(Boolean).join(" · ") || "No brand or SKU"}</p>
            </div>
          </div>
        )
      },
    }),
    col.accessor((p) => p.category?.name ?? "", {
      id: "category",
      header: "Category",
      enableSorting: false,
      meta: { label: "Category", exportValue: (p) => p.category?.name ?? "" },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <span className="block">{row.original.category?.name ?? <span className="text-muted-foreground">None</span>}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.product_type} · {row.original.status === "Auction" ? "Auction" : "Buy It Now"}
          </span>
        </div>
      ),
    }),
    col.accessor("starting_price", {
      header: "Price",
      meta: { label: "Price", exportValue: (p) => p.price },
      cell: ({ row }) => {
        const p = row.original
        const display = (
          <span className="whitespace-nowrap">
            <span className="font-semibold tabular-nums">{formatPrice(Number(p.price))}</span>
            {p.on_sale && <s className="ml-1.5 text-xs text-muted-foreground tabular-nums">{formatPrice(Number(p.starting_price))}</s>}
          </span>
        )
        return (
          <InlineNumber
            guide={G.productPrice}
            value={p.starting_price}
            display={display}
            label={`Price of ${p.title}`}
            disabled={!canEdit || p.state === "In auction" || p.state === "Sold"}
            onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { starting_price: v } })}
          />
        )
      },
    }),
    col.accessor("stock", {
      header: "Stock / delivery",
      meta: { label: "Stock", exportValue: (p) => (p.stock_tracked ? p.stock : p.delivery_time || "Not counted") },
      cell: ({ row }) => {
        const p = row.original
        if (!p.stock_tracked) return <span className="whitespace-nowrap text-muted-foreground">{p.product_type === "Physical" ? "Not counted" : p.delivery_time || "No delivery time"}</span>
        const display = (
          <span className={cn("font-medium whitespace-nowrap tabular-nums", p.stock === 0 ? "text-error" : p.stock <= 5 ? "text-warning-ink" : "text-foreground")}>
            {p.stock === 0 ? "Out of stock" : `${p.stock} in stock`}
          </span>
        )
        return (
          <InlineNumber
            guide={G.productStock}
            value={p.stock}
            decimals={0}
            display={display}
            label={`Stock of ${p.title}`}
            disabled={!canEdit}
            onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { stock: Number(v) } })}
          />
        )
      },
    }),
    col.accessor("state", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <ProductStatePill state={row.original.state} />
          {row.original.tag && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: row.original.tag.color_code }} aria-hidden />
              {row.original.tag.name}
            </span>
          )}
        </div>
      ),
    }),
    col.accessor("updated_at", {
      header: "Updated",
      meta: { label: "Updated", exportValue: (p) => p.updated_at },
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

  /** Phones: the price and stock are buttons, so they can be changed without opening the product */
  const card = (p: ProductRow) => {
    const priceLocked = p.state === "In auction" ? "Set by its auction" : p.state === "Sold" ? "Already sold" : null
    const price = <span className="font-price text-lg">{formatPrice(Number(p.price))}</span>
    return (
      <>
        <div className="flex items-start gap-3">
          {p.thumbnail ? (
            <img src={p.thumbnail} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl border bg-muted object-cover" />
          ) : (
            <span className="grid size-16 shrink-0 place-items-center rounded-xl border bg-muted text-muted-foreground">
              <ImageOff className="size-5" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 leading-snug font-semibold">{p.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <ProductStatePill state={p.state} />
              {p.category && <span className="truncate text-xs text-muted-foreground">{p.category.name}</span>}
            </div>
          </div>
          <div className="-mt-1.5 -mr-2">{rowMenu(p)}</div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {canEdit && !priceLocked ? (
            <InlineNumber
              guide={G.productPrice}
              field={{ name: p.on_sale ? "Price before the sale" : "Price" }}
              value={p.starting_price}
              display={p.on_sale ? <span className="font-price text-lg">{formatPrice(Number(p.starting_price))}</span> : price}
              label={`Price of ${p.title}`}
              onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { starting_price: v } })}
            />
          ) : (
            <PlainFact name="Price" note={priceLocked}>
              {price}
            </PlainFact>
          )}
          {!p.stock_tracked ? (
            <PlainFact name={p.product_type === "Physical" ? "Stock" : "Delivery"} note={p.product_type === "Physical" ? "Never sells out" : null}>
              {p.product_type === "Physical" ? "Not counted" : p.delivery_time || "Not set"}
            </PlainFact>
          ) : canEdit && p.state !== "Sold" ? (
            <InlineNumber
              guide={G.productStock}
              field={{ name: "Stock" }}
              value={p.stock}
              decimals={0}
              display={<span className={cn("font-semibold tabular-nums", p.stock === 0 ? "text-error" : p.stock <= 5 && "text-warning-ink")}>{p.stock === 0 ? "None left" : p.stock}</span>}
              label={`Stock of ${p.title}`}
              onSave={(v) => quickSave.mutateAsync({ id: p.id, body: { stock: Number(v) } })}
            />
          ) : (
            <PlainFact name="Stock" note={p.state === "Sold" ? "Already sold" : null}>
              {p.stock}
            </PlainFact>
          )}
          {p.on_sale && <p className="col-span-2 text-xs text-muted-foreground">On sale: customers pay {formatPrice(Number(p.price))} now.</p>}
        </div>
      </>
    )
  }

  return (
    <>
      <AdminPageHeader
        title="Products"
        description={
          canCreate ? (
            <>
              {total} products.<span className="max-sm:hidden"> Press N to add one.</span>
            </>
          ) : (
            `${total} products in the shop and in auctions.`
          )
        }
        actions={
          <PermissionGate permission={P.createProduct} fallback={null}>
            <Button size="xl" variant="gradient" data-guide={G.addProduct} onClick={() => openProduct("new")}>
              <Plus data-icon="inline-start" /> Add product
            </Button>
          </PermissionGate>
        }
      />
      <DataTable
        id="products"
        columns={columns}
        rows={result.data?.data}
        count={total}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(p) => String(p.id)}
        searchPlaceholder="Search title, brand or SKU"
        mobileCard={card}
        onRowClick={canEdit ? (p) => openProduct(p.id) : undefined}
        exportRows={async () => (await listProducts({ ...params.query, limit: 1000, offset: 0 })).data}
        filters={<ProductFilters params={params} categories={categories.data ?? []} tags={tags.data ?? []} />}
        bulkActions={
          canEdit || canDelete
            ? (selected, clear) => {
                const ids = selected.map((p) => p.id)
                return (
                  <>
                    {canEdit && (
                      <>
                        <Button size="sm" variant="outline" className="bg-card" onClick={() => applyBulk.mutate({ ids, change: { is_published: true } }, { onSuccess: clear })}>
                          <Eye data-icon="inline-start" /> Show
                        </Button>
                        <Button size="sm" variant="outline" className="bg-card" onClick={() => applyBulk.mutate({ ids, change: { is_published: false } }, { onSuccess: clear })}>
                          <EyeOff data-icon="inline-start" /> Hide
                        </Button>
                        <Button size="sm" variant="outline" className="bg-card" onClick={() => setBulk({ mode: "category", rows: selected, clear })}>
                          <FolderInput data-icon="inline-start" /> Category
                        </Button>
                        <Button size="sm" variant="outline" className="bg-card" onClick={() => setBulk({ mode: "tag", rows: selected, clear })}>
                          <Tag data-icon="inline-start" /> Tag
                        </Button>
                        <Button size="sm" variant="outline" className="bg-card" onClick={() => setBulk({ mode: "price", rows: selected, clear })}>
                          <DollarSign data-icon="inline-start" /> Price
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
          icon: <Package className="size-6" aria-hidden />,
          title: "No products yet",
          text: "Add your first product: a photo, a title, a category and a price is all it takes.",
          action: (
            <PermissionGate permission={P.createProduct} fallback={null}>
              <Button size="lg" onClick={() => openProduct("new")}>
                <Plus data-icon="inline-start" /> Add product
              </Button>
            </PermissionGate>
          ),
        }}
      />

      <ProductFormSheet productId={editing} onClose={closeProduct} />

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
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} products?` : `Delete “${deleting?.[0]?.title ?? ""}”?`}
        description="They're removed from the store and the admin lists. Past orders keep their copy. Products in an auction can't be deleted."
        onConfirm={() => remove.mutateAsync(deleting?.map((p) => p.id) ?? [])}
      />
    </>
  )
}

/** A value on a product card that can't be changed there, and why */
function PlainFact({ name, note, children }: { name: string; note?: string | null; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/50 px-3 py-2">
      <p className="text-xs text-muted-foreground">{name}</p>
      <p className="truncate font-medium">{children}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

const MORE_FILTERS = ["sale_mode", "stock_level", "min", "max", "tag"]

function ProductFilters({ params, categories, tags }: { params: TableParams; categories: Category[]; tags: TagRef[] }) {
  const f = params.filters
  const tree = categoryTree(categories)
  const extra = MORE_FILTERS.filter((k) => f[k]).length
  return (
    <>
      <select value={f.category ?? ""} onChange={(e) => params.setFilter("category", e.target.value || null)} aria-label="Category" className={selectClass}>
        <option value="">All categories</option>
        {tree.map((c) => [
          <option key={c.id} value={c.id}>
            {c.name}
          </option>,
          ...c.children.map((s) => (
            <option key={s.id} value={s.id}>
              — {s.name}
            </option>
          )),
        ])}
      </select>
      <select value={f.type ?? ""} onChange={(e) => params.setFilter("type", e.target.value || null)} aria-label="Type" className={selectClass}>
        <option value="">All types</option>
        {PRODUCT_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <select value={f.state ?? ""} onChange={(e) => params.setFilter("state", e.target.value || null)} aria-label="Status" className={selectClass}>
        <option value="">All statuses</option>
        {PRODUCT_STATES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className={cn("h-10 rounded-xl bg-card", extra && "border-primary text-primary")}>
            <SlidersHorizontal data-icon="inline-start" /> More filters{extra ? ` (${extra})` : ""}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-4 p-4">
          <FilterField label="Sold as">
            <select value={f.sale_mode ?? ""} onChange={(e) => params.setFilter("sale_mode", e.target.value || null)} aria-label="Sold as" className={cn(selectClass, "w-full")}>
              <option value="">Buy It Now and auction</option>
              <option value="buy_now">Buy It Now</option>
              <option value="auction">Auction</option>
            </select>
          </FilterField>
          <FilterField label="Stock">
            <select value={f.stock_level ?? ""} onChange={(e) => params.setFilter("stock_level", e.target.value || null)} aria-label="Stock" className={cn(selectClass, "w-full")}>
              <option value="">Any stock</option>
              <option value="low">Low (1 to 5 left)</option>
              <option value="out">Out of stock</option>
              <option value="in">More than 5, or not counted</option>
            </select>
          </FilterField>
          <FilterField label="Price (USD)">
            <div className="flex items-center gap-2">
              <PriceInput label="Lowest price" placeholder="Min" value={f.min ?? ""} onCommit={(v) => params.setFilter("min", v || null)} />
              <span className="text-muted-foreground">to</span>
              <PriceInput label="Highest price" placeholder="Max" value={f.max ?? ""} onCommit={(v) => params.setFilter("max", v || null)} />
            </div>
          </FilterField>
          <FilterField label="Tag">
            <select value={f.tag ?? ""} onChange={(e) => params.setFilter("tag", e.target.value || null)} aria-label="Tag" className={cn(selectClass, "w-full")}>
              <option value="">Any tag</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </FilterField>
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

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-muted-foreground uppercase">{label}</p>
      {children}
    </div>
  )
}

/** Commits on blur or Enter, so typing "150" doesn't reload the list three times */
function PriceInput({ label, placeholder, value, onCommit }: { label: string; placeholder: string; value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  const commit = () => {
    const clean = draft.trim()
    if (clean === value || (clean && !/^\d+(\.\d{1,2})?$/.test(clean))) return
    onCommit(clean)
  }
  return (
    <input
      value={draft}
      inputMode="decimal"
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
      className={cn(selectClass, "w-full min-w-0 tabular-nums")}
    />
  )
}
