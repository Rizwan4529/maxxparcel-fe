import { useState, type FormEvent } from "react"
import { Reorder, useDragControls } from "framer-motion"
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { SelectField, TextField } from "@/components/checkout/Fields"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import type { Category, CategorySlug } from "@/data/types"
import { unsplash } from "@/data/unsplash"
import { useAdminStore } from "@/stores/admin"

const ICONS: { code: Category["icon"]; name: string }[] = [
  { code: "Gpu", name: "Graphics card" },
  { code: "Cpu", name: "Processor" },
  { code: "Keyboard", name: "Keyboard" },
  { code: "Laptop", name: "Laptop" },
  { code: "Code", name: "Code" },
  { code: "Palette", name: "Palette" },
]

export default function CategoriesPage() {
  const categories = useAdminStore((s) => s.categories)
  const products = useAdminStore((s) => s.products)
  const reorder = useAdminStore((s) => s.reorderCategories)
  const deleteCategory = useAdminStore((s) => s.deleteCategory)
  const [editing, setEditing] = useState<Category | null>(null)
  const [open, setOpen] = useState(false)

  const move = (index: number, dir: -1 | 1) => {
    const next = [...categories]
    const [item] = next.splice(index, 1)
    next.splice(index + dir, 0, item)
    reorder(next)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Categories</h1>
          <p className="mt-1 text-sm text-muted-foreground">Drag to reorder. The order here is the order in the store's menus.</p>
        </div>
        <Button
          size="xl"
          variant="gradient"
          onClick={() => {
            setEditing(null)
            setOpen(true)
          }}
        >
          <Plus data-icon="inline-start" /> Add category
        </Button>
      </div>

      <Reorder.Group axis="y" values={categories} onReorder={reorder} className="space-y-2" aria-label="Categories in menu order">
        {categories.map((c, i) => (
          <CategoryRow
            key={c.id}
            category={c}
            index={i}
            total={categories.length}
            count={products.filter((p) => p.category === c.slug).length}
            onMove={move}
            onEdit={() => {
              setEditing(c)
              setOpen(true)
            }}
            onDelete={() => {
              deleteCategory(c.id)
              toast.success("Category deleted", { description: c.name })
            }}
          />
        ))}
      </Reorder.Group>

      <CategoryDialog open={open} onOpenChange={setOpen} category={editing} />
    </div>
  )
}

function CategoryRow({
  category,
  index,
  total,
  count,
  onMove,
  onEdit,
  onDelete,
}: {
  category: Category
  index: number
  total: number
  count: number
  onMove: (index: number, dir: -1 | 1) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={category}
      dragListener={false}
      dragControls={controls}
      className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-soft sm:gap-4 sm:p-4"
      whileDrag={{ scale: 1.02, boxShadow: "var(--shadow-lift)" }}
    >
      <button
        type="button"
        onPointerDown={(e) => controls.start(e)}
        className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-accent active:cursor-grabbing"
        aria-label={`Drag to reorder ${category.name}`}
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
        <CategoryIcon name={category.icon} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{category.name}</p>
        <p className="line-clamp-1 text-sm text-muted-foreground">{category.description}</p>
      </div>
      <span className="hidden rounded-full bg-muted px-2.5 py-1 text-xs font-medium whitespace-nowrap sm:inline">
        {count} {category.type === "service" ? "services" : "products"}
      </span>
      <div className="flex items-center">
        <Button variant="ghost" size="icon-lg" className="size-9" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label={`Move ${category.name} up`}>
          <ArrowUp />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-9"
          onClick={() => onMove(index, 1)}
          disabled={index === total - 1}
          aria-label={`Move ${category.name} down`}
        >
          <ArrowDown />
        </Button>
        <Button variant="ghost" size="icon-lg" className="size-9" onClick={onEdit} aria-label={`Edit ${category.name}`}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-9 text-destructive hover:text-destructive"
          onClick={onDelete}
          disabled={count > 0}
          aria-label={count > 0 ? `${category.name} has products, so it can't be deleted` : `Delete ${category.name}`}
          title={count > 0 ? "Move or delete its products first" : undefined}
        >
          <Trash2 />
        </Button>
      </div>
    </Reorder.Item>
  )
}

function CategoryDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (o: boolean) => void; category: Category | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <CategoryForm key={category?.id ?? "new"} category={category} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function CategoryForm({ category, onDone }: { category: Category | null; onDone: () => void }) {
  const categories = useAdminStore((s) => s.categories)
  const save = useAdminStore((s) => s.saveCategory)
  const [name, setName] = useState(category?.name ?? "")
  const [description, setDescription] = useState(category?.description ?? "")
  const [icon, setIcon] = useState<Category["icon"]>(category?.icon ?? "Keyboard")
  const [type, setType] = useState<Category["type"]>(category?.type ?? "physical")
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2) return setError("Enter a category name.")
    const slug = (category?.slug ??
      trimmed
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")) as CategorySlug
    if (!category && categories.some((c) => c.slug === slug)) return setError("A category with this name already exists.")
    save({
      id: category?.id ?? `cat-${slug}`,
      slug,
      name: trimmed,
      description: description.trim() || `Shop ${trimmed.toLowerCase()} at Maxxparcel.`,
      icon,
      type,
      image: category?.image ?? unsplash("1550745165-9bc0b252726f"),
    })
    toast.success(category ? "Category updated" : "Category added", { description: trimmed })
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogTitle className="font-heading text-lg font-extrabold">{category ? "Edit category" : "Add category"}</DialogTitle>
      <DialogDescription>Categories group products in the store menu, filters and homepage tiles.</DialogDescription>
      <TextField label="Name" autoFocus value={name} onChange={(e) => setName(e.target.value)} error={error ?? undefined} />
      <TextField label="Description" optional value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Icon" options={ICONS} value={icon} onChange={(e) => setIcon(e.target.value as Category["icon"])} />
        <SelectField
          label="Sells"
          options={[
            { code: "physical", name: "Physical products" },
            { code: "service", name: "Services" },
          ]}
          value={type}
          onChange={(e) => setType(e.target.value as Category["type"])}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" className="h-10" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-5">
          {category ? "Save changes" : "Add category"}
        </Button>
      </DialogFooter>
    </form>
  )
}
