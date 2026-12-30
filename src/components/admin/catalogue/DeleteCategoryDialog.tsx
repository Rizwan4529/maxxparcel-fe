import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Ban, FolderInput, FolderTree, Loader2, Package, Trash2, TriangleAlert } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SelectField } from "@/components/checkout/Fields"
import { CATEGORIES_KEY, PRODUCTS_KEY, categoryDeletePreview, categoryTree, deleteCategoriesWithProducts, deleteCategory, type Category, type CategoryDeletePreview } from "@/lib/admin/catalogue"
import { P } from "@/lib/admin/permissions"
import { ATTENTION_KEY } from "@/lib/admin/query"
import { errorMessage } from "@/lib/api"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Deleting a category: move its products to another category (the default), or delete the products too. The second
 * choice asks again, with everything that goes, and the category's name typed in before the red button works.
 */
export function DeleteCategoryDialog({ category, categories, onClose }: { category: Category | null; categories: Category[]; onClose: () => void }) {
  return (
    <Dialog open={category !== null} onOpenChange={(open) => !open && onClose()}>
      {category && <Steps key={category.id} category={category} categories={categories} onClose={onClose} />}
    </Dialog>
  )
}

function Steps({ category, categories, onClose }: { category: Category; categories: Category[]; onClose: () => void }) {
  const client = useQueryClient()
  const canDeleteProducts = useCan(P.deleteProduct)
  const [mode, setMode] = useState<"move" | "delete">("move")
  const [step, setStep] = useState<"choose" | "confirm">("choose")
  const [moveTo, setMoveTo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const own = category.products_count ?? 0
  const hasMore = own > 0 || category.children_count > 0
  const preview = useQuery({
    queryKey: [...CATEGORIES_KEY, "delete-preview", category.id],
    queryFn: ({ signal }) => categoryDeletePreview([category.id], signal),
    enabled: mode === "delete",
  })
  const options = categoryTree(categories.filter((c) => c.id !== category.id && c.parent?.id !== category.id)).flatMap((c) => [
    { code: String(c.id), name: c.name },
    ...c.children.filter((s) => s.id !== category.id).map((s) => ({ code: String(s.id), name: `— ${s.name}` })),
  ])

  const refresh = () => Promise.all([CATEGORIES_KEY, PRODUCTS_KEY, ATTENTION_KEY].map((queryKey) => client.invalidateQueries({ queryKey })))

  const moveAndDelete = async () => {
    if (own && !moveTo) return setError("Choose where the products go.")
    setBusy(true)
    try {
      const { message } = await deleteCategory(category.id, own ? Number(moveTo) : undefined)
      toast.success(message)
      await refresh()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const deleteEverything = async () => {
    setBusy(true)
    try {
      const { message } = await deleteCategoriesWithProducts([category.id])
      toast.success(message)
      await refresh()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
      // Something changed (a bid came in): show the new picture
      void preview.refetch()
    } finally {
      setBusy(false)
    }
  }

  if (step === "confirm" && preview.data) return <ConfirmEverything category={category} preview={preview.data} busy={busy} onBack={() => setStep("choose")} onDelete={() => void deleteEverything()} />

  const total = preview.data?.products
  return (
    <DialogContent className="rounded-2xl p-6 sm:max-w-md" showCloseButton={!busy}>
      <DialogHeader className="flex-row items-start gap-4 text-left">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-error/10 text-error">
          <Trash2 className="size-5" aria-hidden />
        </span>
        <div className="space-y-1.5">
          <DialogTitle className="text-lg">Delete “{category.name}”?</DialogTitle>
          <DialogDescription>
            {hasMore
              ? `${own ? `It has ${plural(own, "product", "products")}` : "It has no products of its own"}${category.children_count ? ` and ${plural(category.children_count, "sub-category", "sub-categories")}` : ""}. What should happen to ${own || category.children_count > 1 ? "them" : "it"}?`
              : "It has no products. This can't be undone."}
          </DialogDescription>
        </div>
      </DialogHeader>

      {hasMore && (
        <div role="radiogroup" aria-label="What happens to its products" className="grid gap-2 sm:pl-14">
          <Choice on={mode === "move"} onPick={() => setMode("move")} icon={<FolderInput />} title="Move its products to another category" text={category.children_count ? "Sub-categories move up to the top level." : "Nothing else changes."} />
          {canDeleteProducts && <Choice on={mode === "delete"} onPick={() => setMode("delete")} icon={<Package />} danger title="Delete the products too" text={category.children_count ? "Its sub-categories and their products go as well." : "They're removed from the store and the admin lists."} />}
          {mode === "move" && own > 0 && (
            <SelectField
              label="Move its products to"
              value={moveTo}
              error={error ?? undefined}
              onChange={(e) => {
                setMoveTo(e.target.value)
                setError(null)
              }}
              options={[{ code: "", name: "Choose a category" }, ...options]}
            />
          )}
        </div>
      )}

      <DialogFooter className="mt-2 gap-2 sm:gap-2">
        <Button variant="outline" size="lg" onClick={onClose} disabled={busy}>
          Keep it
        </Button>
        {mode === "move" ? (
          <Button size="lg" className="bg-error text-white hover:bg-error/90 dark:bg-error dark:hover:bg-error/90" onClick={() => void moveAndDelete()} disabled={busy}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            {own ? "Move products and delete" : "Delete"}
          </Button>
        ) : preview.isError ? (
          <Button size="lg" variant="outline" onClick={() => void preview.refetch()} disabled={preview.isFetching}>
            {preview.isFetching && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Count again
          </Button>
        ) : (
          <Button size="lg" className="bg-error text-white hover:bg-error/90 dark:bg-error dark:hover:bg-error/90" onClick={() => setStep("confirm")} disabled={!preview.data}>
            {preview.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            {total === undefined ? "Counting products…" : `Delete category and ${plural(total, "product", "products")}`}
          </Button>
        )}
      </DialogFooter>
      {preview.isError && <p className="text-[0.8rem] text-destructive sm:text-right">Couldn't count what would be deleted: {errorMessage(preview.error)}</p>}
    </DialogContent>
  )
}

function Choice({ on, onPick, icon, title, text, danger }: { on: boolean; onPick: () => void; icon: React.ReactNode; title: string; text: string; danger?: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors [&_svg]:size-4",
        on ? (danger ? "border-error/50 bg-error/5" : "border-primary/50 bg-primary/5") : "hover:bg-muted/60",
      )}
    >
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border", on && (danger ? "border-error" : "border-primary"))} aria-hidden>
        {on && <span className={cn("size-2.5 rounded-full", danger ? "bg-error" : "bg-primary")} />}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <span className={cn("text-muted-foreground", on && (danger ? "text-error" : "text-primary"))}>{icon}</span>
          {title}
        </span>
        <span className="mt-0.5 block text-[0.8rem] text-muted-foreground">{text}</span>
      </span>
    </button>
  )
}

/** The last check: everything that goes, anything special, and the name typed in */
function ConfirmEverything({ category, preview, busy, onBack, onDelete }: { category: Category; preview: CategoryDeletePreview; busy: boolean; onBack: () => void; onDelete: () => void }) {
  const [typed, setTyped] = useState("")
  const matches = typed.trim().toLowerCase() === category.name.trim().toLowerCase()
  const stuck = preview.blocked.filter((b) => !b.forceable)
  const care = preview.blocked.filter((b) => b.forceable && b.risky)
  const others = preview.blocked.filter((b) => b.forceable && !b.risky)
  const more = preview.products - preview.first_products.length

  return (
    <DialogContent className="flex max-h-[min(46rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg" showCloseButton={!busy}>
      <DialogHeader className="flex-row items-start gap-4 border-b p-5 text-left sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-error/10 text-error">
          <TriangleAlert className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-1">
          <DialogTitle className="text-lg leading-snug">Delete “{category.name}” and everything in it?</DialogTitle>
          <DialogDescription>
            {plural(preview.products, "product", "products")}
            {preview.children.length ? ` and ${plural(preview.children.length, "sub-category", "sub-categories")}` : ""} go with it. Past orders, payments and bids stay readable. This can't be undone.
          </DialogDescription>
        </div>
      </DialogHeader>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 sm:p-6">
        {preview.products > 0 && (
          <section>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Package className="size-4 text-muted-foreground" aria-hidden /> Products
            </h3>
            <ul className="mt-1.5 space-y-0.5 text-sm text-muted-foreground">
              {preview.first_products.map((name) => (
                <li key={name} className="truncate">
                  {name}
                </li>
              ))}
              {more > 0 && <li>and {more} more</li>}
            </ul>
          </section>
        )}

        {preview.children.length > 0 && (
          <section>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <FolderTree className="size-4 text-muted-foreground" aria-hidden /> Sub-categories, deleted too
            </h3>
            <ul className="mt-1.5 divide-y rounded-xl border text-sm">
              {preview.children.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="truncate">{c.name}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{plural(c.products, "product", "products")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {[...stuck, ...care, ...others].length > 0 && (
          <section>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-error">
              <TriangleAlert className="size-4" aria-hidden /> Needs your attention
            </h3>
            <ul className="mt-1.5 divide-y rounded-xl border border-error/25 bg-error/5">
              {[...stuck, ...care, ...others].map((item) => (
                <li key={item.id} className="px-3 py-2.5">
                  <p className="flex items-start justify-between gap-2 text-sm font-semibold">
                    <span className="min-w-0 wrap-break-word">{item.name}</span>
                    {!item.forceable && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[0.7rem] font-semibold text-muted-foreground">
                        <Ban className="size-3" aria-hidden /> Can't go yet
                      </span>
                    )}
                  </p>
                  <p className="text-[0.8rem] text-muted-foreground">{item.reason}</p>
                  {item.forceable && item.effect && (
                    <p className={cn("mt-1 flex items-start gap-1.5 text-[0.8rem] font-medium", item.risky && "text-error")}>
                      <ArrowRight className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {item.effect}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {stuck.length > 0 && <p className="mt-2 text-[0.8rem] font-medium text-error">Nothing can be deleted until {stuck.length === 1 ? "this product is" : "these products are"} free. Try again in a few minutes.</p>}
          </section>
        )}
      </div>

      <div className="space-y-3 border-t bg-muted/30 p-5 sm:p-6">
        <label className="block text-sm">
          <span className="font-medium">
            Type <span className="font-semibold">{category.name}</span> to confirm
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={busy || stuck.length > 0}
            autoComplete="off"
            spellCheck={false}
            aria-label={`Type ${category.name} to confirm`}
            className="mt-1.5 h-11 w-full rounded-xl border bg-card px-3 text-sm outline-none focus:border-error focus:ring-4 focus:ring-error/15 disabled:opacity-60"
          />
        </label>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
          <Button variant="outline" size="lg" onClick={onBack} disabled={busy}>
            Go back
          </Button>
          <Button size="lg" className="bg-error text-white hover:bg-error/90 dark:bg-error dark:hover:bg-error/90" onClick={onDelete} disabled={busy || !matches || stuck.length > 0 || !preview.can_delete}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Delete everything
          </Button>
        </DialogFooter>
      </div>
    </DialogContent>
  )
}
