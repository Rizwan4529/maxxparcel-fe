import { useId, useRef, useState } from "react"
import { useForm, useWatch, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useQueryClient } from "@tanstack/react-query"
import { ImagePlus, Loader2, X } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { FieldShell, inputClass, SelectField, TextField } from "@/components/checkout/Fields"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { CATEGORIES_KEY, PRODUCT_TYPES, categoryTree, saveCategory, type Category } from "@/lib/admin/catalogue"
import { adminRequest } from "@/lib/admin/api"
import { CATEGORY_ICON_NAMES } from "@/lib/category-icons"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

const schema = z.object({
  name: z.string().trim().min(2, "Enter a category name.").max(100, "Keep it under 100 characters."),
  slug: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Use lowercase letters, numbers and dashes."),
  parent: z.string(),
  description: z.string().trim().max(500, "Keep it under 500 characters."),
  icon: z.string(),
  productType: z.enum(["Physical", "Service", "Digital"]),
  featured: z.boolean(),
  active: z.boolean(),
  seoTitle: z.string().trim().max(70, "Search engines cut titles after about 70 characters."),
  seoDescription: z.string().trim().max(170, "Keep it under 170 characters."),
  guide: z.string().max(20000, "Keep the guide under 20,000 characters."),
})
type Values = z.infer<typeof schema>

const MAX_MB = 10

export function CategorySheet({
  category,
  parentId,
  categories,
  onClose,
}: {
  category: Category | "new" | null
  /** Parent of a new sub-category */
  parentId: number | null
  categories: Category[]
  onClose: () => void
}) {
  const editing = category !== null && category !== "new" ? category : null
  return (
    <DetailSheet
      open={category !== null}
      onOpenChange={(o) => !o && onClose()}
      title={editing ? "Edit category" : parentId ? "Add sub-category" : "Add category"}
      description={editing ? editing.name : "Categories group products in the store menu, filters and homepage tiles."}
    >
      {category !== null && <CategoryForm key={editing?.id ?? `new-${parentId}`} category={editing} parentId={parentId} categories={categories} onDone={onClose} />}
    </DetailSheet>
  )
}

function CategoryForm({ category, parentId, categories, onDone }: { category: Category | null; parentId: number | null; categories: Category[]; onDone: () => void }) {
  const queryClient = useQueryClient()
  const fileId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(category?.image ?? null)
  const [imageError, setImageError] = useState<string | null>(null)
  const parentCategory = categories.find((c) => c.id === parentId)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      parent: String(category?.parent?.id ?? parentId ?? ""),
      description: category?.description ?? "",
      icon: category?.icon || "Package",
      productType: category?.product_type ?? parentCategory?.product_type ?? "Physical",
      featured: category?.is_featured ?? false,
      active: (category?.status ?? "Active") === "Active",
      seoTitle: category?.seo_title ?? "",
      seoDescription: category?.seo_description ?? "",
      guide: category?.guide ?? "",
    },
  })
  const [name, seoTitle, seoDescription, description] = useWatch({ control, name: ["name", "seoTitle", "seoDescription", "description"] })

  // A category with sub-categories stays at the top level (one level of nesting)
  const parentOptions = categoryTree(categories).filter((c) => c.id !== category?.id)
  const canNest = !category || category.children_count === 0

  const pick = (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith("image/")) return setImageError("Choose an image file (JPG, PNG or WebP).")
    if (f.size > MAX_MB * 1024 * 1024) return setImageError(`Images must be under ${MAX_MB} MB.`)
    setImageError(null)
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const onSubmit = handleSubmit(async (v) => {
    const body = new FormData()
    body.append("name", v.name)
    if (v.slug) body.append("slug", v.slug)
    body.append("parent", canNest ? v.parent : "")
    body.append("description", v.description)
    body.append("icon", v.icon)
    body.append("product_type", v.productType)
    body.append("is_featured", String(v.featured))
    body.append("status", v.active ? "Active" : "Inactive")
    body.append("seo_title", v.seoTitle)
    body.append("seo_description", v.seoDescription)
    body.append("guide", v.guide.trim())
    if (file) body.append("image", file)
    try {
      const { message, data } = await saveCategory(category?.id ?? null, body)
      // The photo was taken off: a separate JSON request (a multipart form can't send "no file")
      if (category?.image && !preview) await adminRequest("marketplace/v1/category/", { method: "PATCH", query: { id: data.id }, body: { image: null } })
      toast.success(message, { description: data.name })
      await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY })
      onDone()
    } catch (e) {
      toast.error(errorMessage(e) || "The category couldn't be saved.")
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <TextField label="Name" autoFocus placeholder="e.g. Graphics cards" error={errors.name?.message} {...register("name")} />
      <TextField
        label="Link"
        optional
        placeholder={name ? name.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-") : "made-from-the-name"}
        hint="Leave empty to make it from the name."
        error={errors.slug?.message}
        {...register("slug")}
      />
      {canNest ? (
        <SelectField
          label="Inside"
          options={[{ code: "", name: "Top level (in the main menu)" }, ...parentOptions.map((c) => ({ code: String(c.id), name: c.name }))]}
          {...register("parent")}
        />
      ) : (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">This category has sub-categories, so it stays at the top level.</p>
      )}
      <FieldShell label="Description" optional hint={`${description.length}/500`} error={errors.description?.message}>
        {({ id, describedBy }) => <textarea id={id} aria-describedby={describedBy} rows={3} className={cn(inputClass, "h-auto py-2.5 leading-relaxed")} {...register("description")} />}
      </FieldShell>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground/85">Icon</legend>
        <Controller
          control={control}
          name="icon"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Icon" className="grid grid-cols-6 gap-2 sm:grid-cols-9">
              {CATEGORY_ICON_NAMES.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  role="radio"
                  aria-checked={field.value === icon}
                  aria-label={icon}
                  title={icon}
                  onClick={() => field.onChange(icon)}
                  className={cn(
                    "grid aspect-square place-items-center rounded-xl border transition-colors",
                    field.value === icon ? "border-primary bg-secondary text-primary ring-2 ring-primary/20" : "text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  <CategoryIcon name={icon} className="size-5" />
                </button>
              ))}
            </div>
          )}
        />
      </fieldset>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground/85">Image</p>
        <div className="flex items-center gap-4">
          <label
            htmlFor={fileId}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              pick(e.dataTransfer.files[0])
            }}
            className="relative grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-input bg-muted/40 text-muted-foreground transition-colors hover:border-primary/60 has-focus-visible:ring-4 has-focus-visible:ring-primary/20"
          >
            {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden />}
            <input
              ref={fileRef}
              id={fileId}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files?.[0])
                e.target.value = ""
              }}
            />
          </label>
          <div className="space-y-1.5 text-sm">
            <p className="text-muted-foreground">Shown on homepage tiles and the category page. Square works best.</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                {preview ? "Replace" : "Upload"}
              </Button>
              {preview && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-error hover:text-error"
                  onClick={() => {
                    setFile(null)
                    setPreview(null)
                  }}
                >
                  <X data-icon="inline-start" /> Remove
                </Button>
              )}
            </div>
            {imageError && (
              <p role="alert" className="text-error">
                {imageError}
              </p>
            )}
          </div>
        </div>
      </div>

      <SelectField
        label="New products here are"
        options={PRODUCT_TYPES.map((t) => ({ code: t, name: t === "Physical" ? "Physical (ship to an address)" : t === "Service" ? "Services (delivered by the team)" : "Digital (no shipping)" }))}
        {...register("productType")}
      />

      <div className="space-y-2">
        <Controller
          control={control}
          name="featured"
          render={({ field }) => (
            <Toggle label="Feature on the homepage" hint="Shows as a tile in the homepage's category row." checked={field.value} onChange={field.onChange} />
          )}
        />
        <Controller
          control={control}
          name="active"
          render={({ field }) => <Toggle label="Show in the store" hint="Hidden categories keep their products but leave the menus." checked={field.value} onChange={field.onChange} />}
        />
      </div>

      <fieldset className="space-y-4 rounded-2xl border p-4">
        <legend className="px-1 text-sm font-semibold">Search engines</legend>
        <TextField
          label="Page title"
          optional
          placeholder={name ? `${name} | Maxxparcel` : "Uses the name"}
          hint={`${seoTitle.length}/70`}
          error={errors.seoTitle?.message}
          {...register("seoTitle")}
        />
        <FieldShell label="Description" optional hint={`${seoDescription.length}/170`} error={errors.seoDescription?.message}>
          {({ id, describedBy }) => (
            <textarea id={id} aria-describedby={describedBy} rows={2} placeholder="Uses the category description" className={cn(inputClass, "h-auto py-2.5 leading-relaxed")} {...register("seoDescription")} />
          )}
        </FieldShell>
        <FieldShell
          label="Buying guide"
          optional
          hint='Shown under the products. Leave a blank line between paragraphs; start a line with "## " for a heading.'
          error={errors.guide?.message}
        >
          {({ id, describedBy }) => (
            <textarea
              id={id}
              aria-describedby={describedBy}
              rows={8}
              placeholder={"## What to look for\nExplain what matters when choosing, in your own words."}
              className={cn(inputClass, "h-auto py-2.5 font-mono text-[13px] leading-relaxed")}
              {...register("guide")}
            />
          )}
        </FieldShell>
      </fieldset>

      <div className="flex justify-end gap-2 max-sm:action-row-end border-t pt-4">
        <Button type="button" variant="ghost" className="h-11 px-4" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {category ? "Save changes" : "Add category"}
        </Button>
      </div>
    </form>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border bg-card px-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} className="mt-0.5" />
    </label>
  )
}
