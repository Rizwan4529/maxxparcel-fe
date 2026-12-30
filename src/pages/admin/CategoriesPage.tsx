import { useState } from "react"
import { Link } from "react-router-dom"
import { Reorder, useDragControls } from "framer-motion"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, ArrowUp, FolderPlus, FolderTree, GripVertical, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { SelectField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { CategorySheet } from "@/components/admin/catalogue/CategorySheet"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { usePageMeta } from "@/hooks/use-page-meta"
import { CATEGORIES_KEY, PRODUCTS_KEY, categoryTree, deleteCategory, listCategories, reorderCategories, type Category } from "@/lib/admin/catalogue"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { errorMessage } from "@/lib/api"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

type Branch = Category & { children: Category[] }

/** Categories: the store's menu, one level of sub-categories, in the order dragged here. */
export default function CategoriesPage() {
  usePageMeta({ title: "Categories", noindex: true })
  const queryClient = useQueryClient()
  const canEdit = useCan(P.updateCategory)
  const canDelete = useCan(P.deleteCategory)
  const canCreate = useCan(P.createCategory)
  const [editing, setEditing] = useState<Category | "new" | null>(null)
  const [newParent, setNewParent] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  // Order being dragged, per level ("top" or the parent's id), until the server has it
  const [dragged, setDragged] = useState<Record<string, number[]>>({})

  const result = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal) })
  const all = result.data ?? []
  const ordered = (level: string, items: Category[]) => {
    const order = dragged[level]
    return order ? [...items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) : items
  }
  const tree: Branch[] = ordered("top", categoryTree(all)).map((c) => ({ ...c, children: ordered(String(c.id), (c as Branch).children) })) as Branch[]

  const saveOrder = async (level: string, ids: number[]) => {
    try {
      const { message } = await reorderCategories(ids)
      toast.success(message)
      await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY })
    } catch (e) {
      toast.error(errorMessage(e) || "The new order couldn't be saved.")
    } finally {
      setDragged((d) => {
        const next = { ...d }
        delete next[level]
        return next
      })
    }
  }

  const move = (level: string, items: Category[], index: number, dir: -1 | 1) => {
    const ids = items.map((c) => c.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + dir, 0, id)
    setDragged((d) => ({ ...d, [level]: ids }))
    void saveOrder(level, ids)
  }

  const openNew = (parent: number | null) => {
    setNewParent(parent)
    setEditing("new")
  }

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="Drag to reorder: the order here is the order in the store's menus. One level of sub-categories."
        actions={
          <PermissionGate permission={P.createCategory} fallback={null}>
            <Button size="xl" variant="gradient" onClick={() => openNew(null)}>
              <Plus data-icon="inline-start" /> Add category
            </Button>
          </PermissionGate>
        }
      />

      {result.isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading categories">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[74px] animate-pulse rounded-2xl border bg-card" />
          ))}
        </div>
      ) : result.error ? (
        <div className="rounded-2xl border bg-card px-6 py-12 text-center">
          <p className="font-semibold">Categories couldn't be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorMessage(result.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => void result.refetch()}>
            Try again
          </Button>
        </div>
      ) : tree.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
            <FolderTree className="size-6" aria-hidden />
          </span>
          <p className="mt-4 font-heading text-lg font-bold">No categories yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Categories group products in the store menu, filters and homepage tiles.</p>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={tree.map((c) => c.id)}
          onReorder={(ids: number[]) => setDragged((d) => ({ ...d, top: ids }))}
          className="space-y-2"
          aria-label="Categories in menu order"
        >
          {tree.map((c, i) => (
            <CategoryItem
              key={c.id}
              category={c}
              index={i}
              total={tree.length}
              draggable={canEdit}
              onDrop={() => dragged.top && void saveOrder("top", dragged.top)}
              onMove={(dir) => move("top", tree, i, dir)}
              onEdit={canEdit ? () => setEditing(c) : undefined}
              onDelete={canDelete ? () => setDeleting(c) : undefined}
              onAddChild={canCreate ? () => openNew(c.id) : undefined}
            >
              {c.children.length > 0 && (
                <div className="mt-3 ml-6 border-l-2 border-dashed border-border pl-4 sm:ml-[3.25rem]">
                  {c.children.length > 0 && (
                    <Reorder.Group
                      axis="y"
                      values={c.children.map((s) => s.id)}
                      onReorder={(ids: number[]) => setDragged((d) => ({ ...d, [c.id]: ids }))}
                      className="space-y-1.5"
                      aria-label={`Sub-categories of ${c.name}`}
                    >
                      {c.children.map((s, j) => (
                        <CategoryItem
                          key={s.id}
                          category={s}
                          index={j}
                          total={c.children.length}
                          nested
                          draggable={canEdit}
                          onDrop={() => dragged[c.id] && void saveOrder(String(c.id), dragged[c.id])}
                          onMove={(dir) => move(String(c.id), c.children, j, dir)}
                          onEdit={canEdit ? () => setEditing(s) : undefined}
                          onDelete={canDelete ? () => setDeleting(s) : undefined}
                        />
                      ))}
                    </Reorder.Group>
                  )}
                </div>
              )}
            </CategoryItem>
          ))}
        </Reorder.Group>
      )}

      <CategorySheet
        category={editing}
        parentId={newParent}
        categories={all}
        onClose={() => setEditing(null)}
      />

      <DeleteCategoryDialog
        category={deleting}
        categories={all}
        onClose={() => setDeleting(null)}
        onDeleted={() => void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY })}
      />
    </>
  )
}

function CategoryItem({
  category,
  index,
  total,
  nested,
  draggable,
  onDrop,
  onMove,
  onEdit,
  onDelete,
  onAddChild,
  children,
}: {
  category: Category
  index: number
  total: number
  nested?: boolean
  draggable: boolean
  onDrop: () => void
  onMove: (dir: -1 | 1) => void
  onEdit?: () => void
  onDelete?: () => void
  onAddChild?: () => void
  children?: React.ReactNode
}) {
  const controls = useDragControls()
  const count = category.products_count
  return (
    <Reorder.Item
      value={category.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      className={cn("list-none rounded-2xl border bg-card shadow-soft", nested ? "p-2.5 shadow-none" : "p-3 sm:p-4")}
      whileDrag={{ scale: 1.01, boxShadow: "var(--shadow-lift)", zIndex: 10 }}
    >
      <div className="flex items-center gap-3 sm:gap-4">
        {draggable && (
          <button
            type="button"
            onPointerDown={(e) => controls.start(e)}
            className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-accent active:cursor-grabbing"
            aria-label={`Drag to reorder ${category.name}`}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>
        )}
        {category.image ? (
          <img src={category.image} alt="" className={cn("shrink-0 rounded-xl border object-cover", nested ? "size-9" : "size-11")} />
        ) : (
          <span className={cn("grid shrink-0 place-items-center rounded-xl bg-secondary text-primary", nested ? "size-9" : "size-11")}>
            <CategoryIcon name={category.icon} className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">
            {category.name}
            {category.is_featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent/10 px-2 py-0.5 text-[11px] font-bold text-brand-accent-ink">
                <Star className="size-3 fill-current" aria-hidden /> Homepage
              </span>
            )}
            {category.status === "Inactive" && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">Hidden</span>}
          </p>
          <p className="line-clamp-1 text-sm text-muted-foreground">{category.description || `${category.product_type} products · /${category.slug}`}</p>
        </div>
        <Link
          to={`/admin/products?category=${category.id}`}
          className="hidden rounded-full bg-muted px-2.5 py-1 text-xs font-medium whitespace-nowrap hover:bg-secondary hover:text-primary sm:inline"
        >
          {count} {count === 1 ? "product" : "products"}
        </Link>
        <div className="flex items-center">
          {draggable && (
            <>
              <Button variant="ghost" size="icon-lg" className="size-9" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${category.name} up`}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-lg" className="size-9" onClick={() => onMove(1)} disabled={index === total - 1} aria-label={`Move ${category.name} down`}>
                <ArrowDown />
              </Button>
            </>
          )}
          {onAddChild && (
            <Button variant="ghost" size="icon-lg" className="size-9" onClick={onAddChild} aria-label={`Add a sub-category to ${category.name}`} title="Add sub-category">
              <FolderPlus />
            </Button>
          )}
          {onEdit && (
            <Button variant="ghost" size="icon-lg" className="size-9" onClick={onEdit} aria-label={`Edit ${category.name}`}>
              <Pencil />
            </Button>
          )}
          {onDelete && (
            <Button variant="ghost" size="icon-lg" className="size-9 text-destructive hover:text-destructive" onClick={onDelete} aria-label={`Delete ${category.name}`}>
              <Trash2 />
            </Button>
          )}
        </div>
      </div>
      {children}
    </Reorder.Item>
  )
}

function DeleteCategoryDialog({
  category,
  categories,
  onClose,
  onDeleted,
}: {
  category: Category | null
  categories: Category[]
  onClose: () => void
  onDeleted: () => void
}) {
  const [moveTo, setMoveTo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const remove = useAdminMutation(({ id, target }: { id: number; target?: number }) => deleteCategory(id, target), {
    invalidate: [CATEGORIES_KEY],
    onSuccess: onDeleted,
  })
  const count = category?.products_count ?? 0
  const options = categoryTree(categories.filter((c) => c.id !== category?.id && c.parent?.id !== category?.id)).flatMap((c) => [
    { code: String(c.id), name: c.name },
    ...c.children.filter((s) => s.id !== category?.id).map((s) => ({ code: String(s.id), name: `— ${s.name}` })),
  ])

  return (
    <ConfirmDialog
      open={category !== null}
      onOpenChange={(o) => {
        if (!o) {
          setMoveTo("")
          setError(null)
          onClose()
        }
      }}
      title={`Delete “${category?.name ?? ""}”?`}
      confirmLabel={count ? "Move products and delete" : "Delete"}
      description={`${
        category?.children_count
          ? `Its ${category.children_count} sub-categor${category.children_count === 1 ? "y moves" : "ies move"} up to the top level. `
          : ""
      }${count ? `It still has ${count} ${count === 1 ? "product: pick where it should go." : "products: pick where they should go."}` : "It has no products. This can't be undone."}`}
      onConfirm={async () => {
        if (!category) return
        if (count && !moveTo) {
          setError("Choose where the products go.")
          throw new Error("missing target")
        }
        await remove.mutateAsync({ id: category.id, target: count ? Number(moveTo) : undefined })
        setMoveTo("")
      }}
    >
      {count > 0 && (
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
    </ConfirmDialog>
  )
}
