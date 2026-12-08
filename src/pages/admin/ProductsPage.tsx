import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ExternalLink, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { inputClass } from "@/components/checkout/Fields"
import { ProductFormSheet } from "@/components/admin/ProductFormSheet"
import type { Product } from "@/data/types"
import { imageAt } from "@/data/unsplash"
import { useAdminStore } from "@/stores/admin"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

export default function ProductsPage() {
  const products = useAdminStore((s) => s.products)
  const categories = useAdminStore((s) => s.categories)
  const deleteProduct = useAdminStore((s) => s.deleteProduct)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [type, setType] = useState("all")
  const [stock, setStock] = useState("all")
  const [editing, setEditing] = useState<Product | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [toDelete, setToDelete] = useState<Product | null>(null)

  const openNew = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (p: Product) => {
    setEditing(p)
    setFormOpen(true)
  }

  // Press "n" anywhere on the page (outside a field) to add a product
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]")) return
      e.preventDefault()
      setEditing(null)
      setFormOpen(true)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (q && !`${p.title} ${p.brand}`.toLowerCase().includes(q)) return false
      if (category !== "all" && p.category !== category) return false
      if (type !== "all" && p.type !== type) return false
      if (stock === "low" && !(p.type === "physical" && (p.stock ?? 0) > 0 && (p.stock ?? 0) <= 5)) return false
      if (stock === "out" && !(p.type === "physical" && (p.stock ?? 0) === 0)) return false
      return true
    })
  }, [products, query, category, type, stock])

  const categoryName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug
  const selectClass = cn(inputClass, "h-10 w-auto min-w-36 pr-3 text-sm")

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {products.length} products. Press <kbd className="rounded border bg-muted px-1.5 font-sans text-xs">N</kbd> to add one.
          </p>
        </div>
        <Button size="xl" variant="gradient" onClick={openNew}>
          <Plus data-icon="inline-start" /> Add product
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-soft">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="product-search" className="sr-only">
            Search products
          </label>
          <input
            id="product-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or brand"
            className={cn(inputClass, "h-10 pl-9 text-sm")}
          />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)} className={selectClass}>
          <option value="all">All types</option>
          <option value="physical">Physical</option>
          <option value="service">Services</option>
        </select>
        <select aria-label="Filter by stock" value={stock} onChange={(e) => setStock(e.target.value)} className={selectClass}>
          <option value="all">Any stock</option>
          <option value="low">Low stock (5 or less)</option>
          <option value="out">Out of stock</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">Products, {filtered.length} shown</caption>
            <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Product</th>
                <th scope="col" className="px-4 py-3 font-medium">Category</th>
                <th scope="col" className="px-4 py-3 font-medium">Price</th>
                <th scope="col" className="px-4 py-3 font-medium">Stock / delivery</th>
                <th scope="col" className="px-4 py-3 font-medium">Badges</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((p) => {
                const stockLevel = p.stock ?? 0
                return (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img src={imageAt(p.images[0], 120)} alt="" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
                        <div className="min-w-0">
                          <button type="button" onClick={() => openEdit(p)} className="line-clamp-1 text-left font-semibold hover:text-primary">
                            {p.title}
                          </button>
                          <p className="text-xs text-muted-foreground">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{categoryName(p.category)}</span>
                      <span className="text-xs text-muted-foreground">{p.type === "service" ? "Service" : "Physical"}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-semibold tabular-nums">{formatPrice(p.price)}</span>
                      {p.compareAtPrice && (
                        <s className="ml-1.5 text-xs text-muted-foreground">{formatPrice(p.compareAtPrice)}</s>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {p.type === "service" ? (
                        <span className="text-muted-foreground">{p.deliveryTime}</span>
                      ) : (
                        <span
                          className={cn(
                            "font-medium tabular-nums",
                            stockLevel === 0 ? "text-destructive" : stockLevel <= 5 ? "text-warning-ink" : "text-foreground",
                          )}
                        >
                          {stockLevel === 0 ? "Out of stock" : `${stockLevel} in stock`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.badges.length === 0 && <span className="text-muted-foreground">None</span>}
                        {p.badges.map((b) => (
                          <span key={b} className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium whitespace-nowrap text-secondary-foreground">
                            {b}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="outline" className="h-9 gap-1.5 rounded-btn" onClick={() => openEdit(p)}>
                          <Pencil className="size-3.5" aria-hidden /> Edit
                          <span className="sr-only">{p.title}</span>
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-lg" className="size-9" aria-label={`More actions for ${p.title}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/product/${p.slug}`}>
                                <ExternalLink aria-hidden /> View in store
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(p)}>
                              <Trash2 aria-hidden /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="px-6 py-14 text-center">
            <p className="font-semibold">No products match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different search, or clear the filters.</p>
            <Button
              variant="outline"
              className="mt-4 h-10 rounded-btn"
              onClick={() => {
                setQuery("")
                setCategory("all")
                setType("all")
                setStock("all")
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>

      <ProductFormSheet open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="font-heading text-lg font-extrabold">Delete this product?</DialogTitle>
          <DialogDescription>
            “{toDelete?.title}” will be removed from the store. Orders that include it are not affected.
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" className="h-10" onClick={() => setToDelete(null)}>
              Keep product
            </Button>
            <Button
              variant="destructive"
              className="h-10 bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (!toDelete) return
                deleteProduct(toDelete.id)
                toast.success("Product deleted", { description: toDelete.title })
                setToDelete(null)
              }}
            >
              Delete product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
