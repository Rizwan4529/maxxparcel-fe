import { useEffect } from "react"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { inputClass, SelectField, TextField, FieldShell } from "@/components/checkout/Fields"
import { ImageDropzone } from "@/components/admin/ImageDropzone"
import type { Category, Product, ProductBadge } from "@/data/types"
import { useAdminStore } from "@/stores/admin"
import { cn } from "@/lib/utils"

const BADGES: ProductBadge[] = ["Best Seller", "Hot Deal", "New", "Limited Stock", "Top Rated", "Staff Pick"]
const DELIVERY_PRESETS = ["3 days", "7 days", "14 days", "21 days"]

const money = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0), msg)

const schema = z
  .object({
    images: z.array(z.string()),
    title: z.string().trim().min(3, "Give the product a title (at least 3 characters)."),
    brand: z.string().trim(),
    price: money("Enter a price, like 49.99.").refine((v) => v !== "" && Number(v) > 0, "Enter a price above 0."),
    compareAtPrice: money("Enter a number, like 59.99, or leave it empty."),
    category: z.string().min(1, "Choose a category."),
    type: z.enum(["physical", "service"]),
    stock: z.string().trim(),
    deliveryTime: z.string().trim(),
    shortDescription: z.string().trim().min(10, "Add a one-line summary (at least 10 characters)."),
    longDescription: z.string().trim(),
    badges: z.array(z.string()),
    specs: z.array(z.object({ label: z.string().trim(), value: z.string().trim() })),
  })
  .superRefine((v, ctx) => {
    if (v.compareAtPrice && Number(v.compareAtPrice) <= Number(v.price)) {
      ctx.addIssue({ code: "custom", path: ["compareAtPrice"], message: "The compare-at price should be higher than the price." })
    }
    if (v.type === "physical" && !/^\d+$/.test(v.stock)) {
      ctx.addIssue({ code: "custom", path: ["stock"], message: "Enter how many are in stock (a whole number)." })
    }
    if (v.type === "service" && !v.deliveryTime) {
      ctx.addIssue({ code: "custom", path: ["deliveryTime"], message: "Enter a delivery time, like 7 days." })
    }
  })

type FormValues = z.input<typeof schema>

const empty = (category?: Category): FormValues => ({
  images: [],
  title: "",
  brand: "",
  price: "",
  compareAtPrice: "",
  category: category?.slug ?? "",
  type: category?.type ?? "physical",
  stock: "10",
  deliveryTime: "7 days",
  shortDescription: "",
  longDescription: "",
  badges: [],
  specs: [{ label: "", value: "" }],
})

const toForm = (p: Product): FormValues => ({
  images: p.images,
  title: p.title,
  brand: p.brand,
  price: String(p.price),
  compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : "",
  category: p.category,
  type: p.type,
  stock: String(p.stock ?? 0),
  deliveryTime: p.deliveryTime ?? "",
  shortDescription: p.shortDescription,
  longDescription: p.longDescription,
  badges: p.badges,
  specs: p.specs.length ? p.specs : [{ label: "", value: "" }],
})

/** New ids and dates for products created in the admin. */
const newProductId = () => `p-${Date.now().toString(36)}`
const uniqueSuffix = () => Date.now().toString(36)
const todayIso = () => new Date().toISOString().slice(0, 10)

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")

type ProductFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Product to edit, or null to create */
  product: Product | null
}

export function ProductFormSheet({ open, onOpenChange, product }: ProductFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-2xl">
        {open && <ProductForm key={product?.id ?? "new"} product={product} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const categories = useAdminStore((s) => s.categories)
  const products = useAdminStore((s) => s.products)
  const saveProduct = useAdminStore((s) => s.saveProduct)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: product ? toForm(product) : empty(),
    mode: "onTouched",
  })
  const specs = useFieldArray({ control, name: "specs" })
  const type = useWatch({ control, name: "type" })
  const deliveryTime = useWatch({ control, name: "deliveryTime" })

  useEffect(() => {
    setFocus("title")
  }, [setFocus])

  const onSubmit = handleSubmit(async (v, event) => {
    // "Save and add another" is a second submit button with data-intent="another"
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLElement | null | undefined
    const addAnother = submitter?.dataset.intent === "another"
    await new Promise((r) => setTimeout(r, 250))
    const category = categories.find((c) => c.slug === v.category)
    let slug = product?.slug ?? slugify(v.title)
    if (!product && products.some((p) => p.slug === slug)) slug = `${slug}-${uniqueSuffix()}`
    const images = v.images.length ? v.images : [category?.image ?? ""]
    const next: Product = {
      ...(product ?? { rating: 0, reviewCount: 0, soldCount: 0, createdAt: todayIso() }),
      id: product?.id ?? newProductId(),
      slug,
      title: v.title,
      brand: v.brand || (v.type === "service" ? "Maxxparcel Studio" : "Maxxparcel"),
      shortDescription: v.shortDescription,
      longDescription: v.longDescription || v.shortDescription,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : undefined,
      images,
      category: v.category as Product["category"],
      type: v.type,
      stock: v.type === "physical" ? Number(v.stock) : undefined,
      deliveryTime: v.type === "service" ? v.deliveryTime : undefined,
      badges: v.badges as ProductBadge[],
      specs: v.specs.filter((s) => s.label && s.value),
      tags: [...v.title.toLowerCase().split(/\s+/), category?.name.toLowerCase() ?? ""].filter(Boolean),
    } as Product
    saveProduct(next)
    toast.success(product ? "Product updated" : "Product added", { description: next.title })
    if (addAnother) {
      reset(empty(category))
      setFocus("title")
    } else {
      onDone()
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b px-6 py-4">
        <SheetTitle className="font-heading text-xl font-extrabold">{product ? "Edit product" : "Add product"}</SheetTitle>
        <SheetDescription>
          {product ? "Changes show in the store right away (this visit only)." : "Only the title, price, category and summary are required."}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        <Controller control={control} name="images" render={({ field }) => <ImageDropzone value={field.value} onChange={field.onChange} />} />

        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <TextField
            label="Title"
            placeholder="e.g. Corsair K70 RGB Keyboard"
            error={errors.title?.message}
            {...register("title")}
          />
          <TextField label="Brand" optional placeholder="e.g. Corsair" {...register("brand")} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Price (USD)" inputMode="decimal" placeholder="0.00" error={errors.price?.message} {...register("price")} />
          <TextField
            label="Compare-at price"
            optional
            inputMode="decimal"
            placeholder="Shown struck through"
            error={errors.compareAtPrice?.message}
            {...register("compareAtPrice")}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Category"
            error={errors.category?.message}
            options={[{ code: "", name: "Choose a category" }, ...categories.map((c) => ({ code: c.slug, name: c.name }))]}
            {...register("category", {
              onChange: (e) => {
                const c = categories.find((x) => x.slug === e.target.value)
                if (c) setValue("type", c.type)
              },
            })}
          />
          <FieldShell label="Type">
            {() => (
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Product type" className="grid h-11 grid-cols-2 rounded-lg bg-muted p-1">
                    {(["physical", "service"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={field.value === t}
                        onClick={() => field.onChange(t)}
                        className={cn(
                          "rounded-md text-sm font-medium text-muted-foreground transition-colors",
                          field.value === t && "bg-card text-foreground shadow-sm",
                        )}
                      >
                        {t === "physical" ? "Physical product" : "Service"}
                      </button>
                    ))}
                  </div>
                )}
              />
            )}
          </FieldShell>
        </div>

        {type === "physical" ? (
          <TextField label="Units in stock" inputMode="numeric" error={errors.stock?.message} wrapperClassName="sm:max-w-[50%]" {...register("stock")} />
        ) : (
          <div className="space-y-2">
            <TextField label="Delivery time" placeholder="e.g. 7 days" error={errors.deliveryTime?.message} {...register("deliveryTime")} />
            <div className="flex flex-wrap gap-2" aria-label="Quick delivery times">
              {DELIVERY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setValue("deliveryTime", d, { shouldValidate: true })}
                  className={cn(
                    "h-8 rounded-full border px-3 text-sm transition-colors",
                    deliveryTime === d ? "border-primary bg-secondary text-secondary-foreground" : "hover:border-primary/50",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        <TextField
          label="Summary"
          placeholder="One line shown on product cards"
          error={errors.shortDescription?.message}
          {...register("shortDescription")}
        />
        <FieldShell label="Description" optional>
          {({ id, describedBy }) => (
            <textarea
              id={id}
              aria-describedby={describedBy}
              rows={4}
              placeholder="Full description for the product page"
              className={cn(inputClass, "h-auto py-2.5 leading-relaxed")}
              {...register("longDescription")}
            />
          )}
        </FieldShell>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-foreground/85">Badges</legend>
          <Controller
            control={control}
            name="badges"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {BADGES.map((b) => {
                  const on = field.value.includes(b)
                  return (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? field.value.filter((x) => x !== b) : [...field.value, b])}
                      className={cn(
                        "h-8 rounded-full border px-3 text-sm font-medium transition-colors",
                        on ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50",
                      )}
                    >
                      {b}
                    </button>
                  )
                })}
              </div>
            )}
          />
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-foreground/85">Specs</legend>
          <ul className="space-y-2">
            {specs.fields.map((f, i) => (
              <li key={f.id} className="flex gap-2">
                <label className="sr-only" htmlFor={`spec-label-${f.id}`}>
                  Spec {i + 1} name
                </label>
                <input id={`spec-label-${f.id}`} placeholder="Name, e.g. Memory" className={cn(inputClass, "flex-1")} {...register(`specs.${i}.label`)} />
                <label className="sr-only" htmlFor={`spec-value-${f.id}`}>
                  Spec {i + 1} value
                </label>
                <input id={`spec-value-${f.id}`} placeholder="Value, e.g. 16GB" className={cn(inputClass, "flex-1")} {...register(`specs.${i}.value`)} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xl"
                  onClick={() => specs.remove(i)}
                  aria-label={`Remove spec ${i + 1}`}
                  disabled={specs.fields.length === 1}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
          <Button type="button" variant="ghost" className="mt-2 h-9 gap-1.5 text-primary" onClick={() => specs.append({ label: "", value: "" })}>
            <Plus className="size-4" aria-hidden /> Add spec
          </Button>
        </fieldset>
      </div>

      <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t bg-card px-6 py-4">
        <Button type="button" variant="ghost" className="h-11 px-4" onClick={onDone}>
          Cancel
        </Button>
        {!product && (
          <Button type="submit" data-intent="another" variant="outline" className="h-11 px-4" disabled={isSubmitting}>
            Save and add another
          </Button>
        )}
        <Button type="submit" size="xl" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {product ? "Save changes" : "Save product"}
        </Button>
      </SheetFooter>
    </form>
  )
}
