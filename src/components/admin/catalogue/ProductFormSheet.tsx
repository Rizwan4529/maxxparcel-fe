import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Controller, useFieldArray, useForm, useWatch, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  BookOpen,
  Box,
  ChevronDown,
  ClipboardList,
  Coins,
  ExternalLink,
  Gavel,
  History,
  House,
  ImageIcon,
  ListChecks,
  Loader2,
  Plus,
  Receipt,
  Rotate3d,
  SlidersHorizontal,
  Sparkles,
  ArrowUpDown,
  Trash2,
  Truck,
  TriangleAlert,
} from "lucide-react"
import { toast } from "@/lib/toast"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { FieldShell, inputClass, SelectField, TextField } from "@/components/checkout/Fields"
import { LeaveGuard } from "@/components/admin/LeaveGuard"
import { ImageDropzone } from "@/components/admin/ImageDropzone"
import { RichTextEditor } from "@/components/admin/RichTextEditor"
import { CoinPhotos } from "@/components/admin/catalogue/CoinPhotos"
import { CoinTemplateButton } from "@/components/admin/catalogue/CoinTemplateButton"
import { ProductStatePill } from "@/components/admin/catalogue/ProductStatePill"
import { HeroReplaceDialog } from "@/components/admin/catalogue/HeroReplaceDialog"
import {
  CATEGORIES_KEY,
  PRODUCTS_KEY,
  categoryTree,
  getProduct,
  isCoinCategory,
  listAuctionOptions,
  listCategories,
  listCountries,
  listProducts,
  listTagOptions,
  saveProduct,
  uploadProductPhoto,
  type Category,
  type Photo,
  type Product,
} from "@/lib/admin/catalogue"
import { SpinPanel } from "@/components/admin/spin/SpinPanel"
import type { CoinTemplate } from "@/lib/admin/coin-templates"
import { BADGES, DELIVERY_PRESETS, emptyProduct, formToPayload, productSchema, productToForm, slugify, type ProductFormValues } from "@/lib/admin/product-form"
import { useMenuMode } from "@/hooks/admin/use-admin-nav"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { historyHref } from "@/lib/admin/audit"
import { errorMessage } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

/** What each field is called, for "Price and Packed weight need fixing" under the form */
const FIELD_LABELS: Partial<Record<keyof ProductFormValues, string>> = {
  gallery: "Photos", front: "Front photo", back: "Back photo", side: "Edge photo", title: "Title", slug: "Link",
  brand: "Brand", category: "Category", productType: "Type", shortDescription: "Summary", description: "Description",
  badges: "Labels", tag: "Tag", saleMode: "How it's sold", auction: "Auction", auctionQueue: "Next auction",
  price: "Price", discount: "Discount", discountEnd: "Discount end", cost: "Cost", sku: "SKU", gtin: "Barcode",
  mpn: "Part number", trackStock: "Track stock", stock: "Stock", maxPerOrder: "Most per order",
  shipWeight: "Packed weight", shipLength: "Length", shipWidth: "Width", shipHeight: "Height", shipNotes: "Packing notes",
  deliveryTime: "Delivery time", included: "What's included", kickoffNotes: "After the order", specs: "Specs",
  year: "Year", metal: "Metal", weight: "Weight", country: "Country", spin: "Spin settings", history: "History",
  collectorNotes: "Collector notes", heroOrder: "Hero",
}

/**
 * Add or edit a product. "Add a product in under a minute": a photo, title, category and price are all that's needed;
 * the rest sits in sections below, and the fields change with the product's type (shipping for physical goods,
 * delivery for services) and category (coin details and spin photos).
 */
export function ProductFormSheet({
  productId,
  coins = false,
  onClose,
}: {
  productId: number | "new" | null
  /** Opened from the Coins page: a coin category is chosen already and the coin fields come first */
  coins?: boolean
  onClose: (saved?: boolean) => void
}) {
  const noun = coins ? "coin" : "product"
  const open = productId !== null
  const editingId = typeof productId === "number" ? productId : null
  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal), enabled: open })
  const product = useQuery({
    queryKey: [...PRODUCTS_KEY, "one", editingId],
    queryFn: ({ signal }) => getProduct(editingId as number, signal),
    enabled: editingId !== null,
  })
  const loading = categories.isPending || (editingId !== null && product.isPending)
  const failed = categories.error || (editingId !== null && product.error)

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-2xl">
        {!open ? null : loading ? (
          <>
            <SheetHeader className="border-b px-6 py-5">
              <SheetTitle className="font-heading text-xl font-extrabold">{`${editingId ? "Edit" : "Add"} ${noun}`}</SheetTitle>
              <SheetDescription>Loading…</SheetDescription>
            </SheetHeader>
            <div className="space-y-4 p-6" aria-hidden>
              <div className="h-36 animate-pulse rounded-2xl bg-muted" />
              <div className="h-11 animate-pulse rounded-lg bg-muted" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 animate-pulse rounded-lg bg-muted" />
                <div className="h-11 animate-pulse rounded-lg bg-muted" />
              </div>
            </div>
          </>
        ) : failed ? (
          <>
            <SheetHeader className="border-b px-6 py-5">
              <SheetTitle className="font-heading text-xl font-extrabold">Couldn't open the {noun}</SheetTitle>
              <SheetDescription>{errorMessage(failed) || "Please try again."}</SheetDescription>
            </SheetHeader>
            <div className="p-6">
              <Button variant="outline" onClick={() => void (categories.error ? categories.refetch() : product.refetch())}>
                Try again
              </Button>
            </div>
          </>
        ) : (
          <ProductForm key={editingId ?? "new"} coins={coins} product={editingId ? (product.data ?? null) : null} categories={categories.data ?? []} onDone={onClose} />
        )}
      </SheetContent>
    </Sheet>
  )
}

function ProductForm({ product, coins, categories, onDone }: { product: Product | null; coins: boolean; categories: Category[]; onDone: (saved?: boolean) => void }) {
  const queryClient = useQueryClient()
  const canReadAuctions = useCan(P.readAuction)
  const canReadLog = useCan(P.readAudit)
  const tags = useQuery({ queryKey: ["admin", "tags", "options"], queryFn: ({ signal }) => listTagOptions(signal) })
  const auctions = useQuery({
    queryKey: ["admin", "auctions", "options"],
    queryFn: ({ signal }) => listAuctionOptions(signal),
    enabled: !product && canReadAuctions,
  })
  const [slugTouched, setSlugTouched] = useState(!!product)
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const { simple } = useMenuMode()
  /** The text editors only read their value once: a new round shows what a template or the next coin put in */
  const [round, setRound] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  /** The pick a new hero pick replaces when the hero is full */
  const [heroReplace, setHeroReplace] = useState<number | null>(null)
  const [askReplace, setAskReplace] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setFocus,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product ? productToForm(product, categories) : emptyProduct(coins ? categories.find(isCoinCategory) : undefined),
    mode: "onTouched",
  })

  const [categoryId, productType, saleMode, price, discount, cost, title, published] = useWatch({
    control,
    name: ["category", "productType", "saleMode", "price", "discount", "cost", "title", "published"],
  })
  const [front, back, side, gallery, spin] = useWatch({ control, name: ["front", "back", "side", "gallery", "spin"] })
  const category = categories.find((c) => String(c.id) === categoryId)
  const coin = isCoinCategory(category)
  const coinLayout = coins && coin
  const countries = useQuery({ queryKey: ["admin", "countries"], queryFn: ({ signal }) => listCountries(signal), enabled: coin, staleTime: Infinity })
  const physical = productType === "Physical"
  const inAuction = !!product && product.status === "Auction"

  useEffect(() => {
    // On a phone the keyboard would cover the photos, which come first
    if (!product && window.matchMedia("(pointer: fine)").matches) setFocus("title")
  }, [product, setFocus])

  const onSubmit = handleSubmit(async (values, event) => {
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLElement | null | undefined
    const addAnother = submitter?.dataset.intent === "another"
    setFormError(null)
    // Left to the server unless it was typed, so a second coin with the same title gets a link of its own
    const slug = slugTouched ? values.slug : ""
    try {
      const payload: Record<string, unknown> = formToPayload({ ...values, slug }, { creating: !product, coin })
      // The hero was full: the pick chosen to make room
      if (values.showInHero && heroReplace) payload.hero_replace = heroReplace
      const { message, data } = await saveProduct(product?.id ?? null, payload)
      toast.success(message, { description: data.title })
      await queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY })
      if (addAnother) {
        // The next coin usually goes the same way as this one
        reset({ ...emptyProduct(category), ...(coinLayout ? { saleMode: values.saleMode, auction: values.auction, auctionQueue: values.auctionQueue } : {}) })
        setRound((n) => n + 1)
        setSlugTouched(false)
        setFocus("title")
      } else {
        onDone(true)
      }
    } catch (e) {
      const text = errorMessage(e) || "The product couldn't be saved."
      setFormError(text)
      toast.error(text)
    }
  }, (_errors, event) => {
    // The sections with an error open on the next render: then the first wrong field is brought into view
    const form = event?.target instanceof HTMLFormElement ? event.target : null
    requestAnimationFrame(() => requestAnimationFrame(() => focusFirstError(form)))
  })

  /** Scrolls to a field (its section is already open, as it has an error) and puts the cursor in it */
  const focusField = (key: keyof ProductFormValues) => {
    const form = formRef.current
    const target =
      form?.querySelector<HTMLElement>(`[name="${key}"]`) ??
      form?.querySelector<HTMLElement>(`[data-field="${key}"] [aria-invalid="true"], [data-field="${key}"] input, [data-field="${key}"] button`)
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" })
      target.focus({ preventScroll: true })
    } else setFocus(key)
  }
  const focusFirstError = (form: HTMLFormElement | null) => {
    const target = form?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? form?.querySelector<HTMLElement>("[data-invalid] button[aria-expanded]")
    if (!target) return
    target.scrollIntoView({ behavior: "smooth", block: "center" })
    target.focus({ preventScroll: true })
  }

  const applyTemplate = async (template: CoinTemplate) => {
    const before = getValues()
    const { matchCountry, matchTag } = await import("@/lib/admin/coin-templates")
    const set = (values: Partial<ProductFormValues>) => {
      for (const [key, value] of Object.entries(values)) setValue(key as keyof ProductFormValues, value, { shouldDirty: true })
      clearErrors(Object.keys(values) as (keyof ProductFormValues)[])
      setRound((n) => n + 1)
    }
    const filled = {
      title: template.title,
      slug: slugTouched ? before.slug : slugify(template.title),
      year: String(template.year),
      weight: String(template.weight),
      metal: template.metal,
      country: matchCountry(template, countries.data ?? []) || before.country,
      tag: matchTag(template, tags.data ?? []) || before.tag,
      description: template.description,
      history: template.history,
      collectorNotes: template.notes,
      // A price that was typed stays
      price: before.price || String(before.saleMode === "Auction" ? template.start : template.buyNow),
    }
    set(filled)
    toast.success(`${template.name} filled in`, {
      description: "Check the year and the price.",
      action: { label: "Undo", onClick: () => set(Object.fromEntries(Object.keys(filled).map((key) => [key, before[key as keyof ProductFormValues]]))) },
    })
  }

  const salePrice = discount && Number(price) > 0 && Number(discount) >= 1 && Number(discount) <= 99 ? (Number(price) * (100 - Number(discount))) / 100 : null
  const margin = cost && Number(price) > 0 ? Number(salePrice ?? price) - Number(cost) : null
  const tree = categoryTree(categories)
  const has = (...keys: (keyof ProductFormValues)[]) => keys.some((k) => !!errors[k])
  const errorKeys = Object.keys(errors) as (keyof ProductFormValues)[]

  // The hero: where this one is, how many are picked, and why customers wouldn't see it (worked out as you type)
  const [stock, trackStock] = useWatch({ control, name: ["stock", "trackStock"] })
  const heroMax = product?.hero?.max ?? 10
  const wasPick = !!product?.hero?.position
  const picks = useQuery({
    queryKey: [...PRODUCTS_KEY, "hero-picks"],
    queryFn: ({ signal }) => listProducts({ show_in_hero: "true", limit: 20, offset: 0, order_by: "id", order: "asc" }, signal),
    enabled: !wasPick,
    select: (r) => [...r.data].filter((row) => row.hero_position).sort((a, b) => a.hero_position! - b.hero_position!),
  })
  const heroPicks = (picks.data ?? []).filter((row) => row.id !== product?.id).map((row) => ({ id: row.id, title: row.title, image: row.thumbnail }))
  const heroCount = wasPick ? product!.hero!.count : heroPicks.length
  const heroPosition = wasPick ? product!.hero!.position : null
  const heroFull = !wasPick && heroCount >= heroMax
  const heroProblems = [
    !published && "Hidden from the store (switch on \"Show on the store\")",
    saleMode === "Auction" && "Sold at auction, not Buy It Now",
    physical && trackStock && String(stock).trim() !== "" && Number(stock) < 1 && "Sold out",
    !(gallery?.length || front) && "No photo",
  ].filter(Boolean) as string[]

  // Each field once; the simple form and the full one below only arrange them differently
  const photosField = (
    <div data-guide={G.formPhotos}>
      <Controller
        control={control}
        name="gallery"
        render={({ field }) => (
          <ImageDropzone<Photo>
            value={field.value}
            onChange={field.onChange}
            upload={uploadProductPhoto}
            urlOf={(p) => p.image}
            keyOf={(p) => p.id}
            max={12}
            label="Photos"
                onBusyChange={setUploading}
            renderCaption={(p, i) => (
              <input
                value={p.alt}
                onChange={(e) => field.onChange(field.value.map((x, idx) => (idx === i ? { ...x, alt: e.target.value } : x)))}
                placeholder="Describe it"
                aria-label={`Description of photo ${i + 1}`}
                maxLength={200}
                className="h-8 w-full rounded-md border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            )}
          />
        )}
      />
      {errors.gallery?.message && (
        <p role="alert" className="mt-2 text-[0.8rem] text-destructive">
          {coin ? "Add a front photo or at least one gallery photo." : errors.gallery.message}
        </p>
      )}
    </div>
  )
  const titleField = (
    <TextField
      label="Title"
      data-guide={G.formTitle}
      placeholder={coins ? "e.g. 1921 Morgan Silver Dollar" : "e.g. Corsair K70 RGB Keyboard"}
      error={errors.title?.message}
      {...register("title", {
        onChange: (e) => {
          if (!slugTouched) setValue("slug", slugify(e.target.value))
        },
      })}
    />
  )
  const brandField = (
    <TextField label="Brand" optional placeholder="e.g. Corsair" {...register("brand")} />
  )
  const linkField = (
    <FieldShell label="Link" error={errors.slug?.message} hint={!slugTouched ? "Made from the title. Edit it to choose your own." : undefined}>
      {({ id, describedBy, invalid }) => (
        <div className={cn(inputClass, "flex items-center gap-0 px-0 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15")}>
          <span className="pl-3.5 text-sm whitespace-nowrap text-muted-foreground">/product/</span>
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            placeholder={slugify(title) || "product-name"}
            className="h-full min-w-0 flex-1 bg-transparent pr-3.5 outline-none"
            {...register("slug", { onChange: () => setSlugTouched(true), setValueAs: (v: string) => v.trim().toLowerCase() })}
          />
        </div>
      )}
    </FieldShell>
  )
  const categoryField = (
    <SelectField
      label="Category"
      data-guide={G.formCategory}
      error={errors.category?.message}
      options={[
        { code: "", name: "Choose a category" },
        ...tree.flatMap((c) => [{ code: String(c.id), name: c.name }, ...c.children.map((s) => ({ code: String(s.id), name: `— ${s.name}` }))]),
      ]}
      {...register("category", {
        onChange: (e) => {
          const picked = categories.find((c) => String(c.id) === e.target.value)
          if (picked && !product) {
            setValue("productType", picked.product_type)
            if (picked.product_type === "Service" && !getValues("deliveryTime")) setValue("deliveryTime", "7 days")
          }
        },
      })}
    />
  )
  const typeField = (
    <FieldShell label="Type">
      {() => (
        <Controller
          control={control}
          name="productType"
          render={({ field }) => (
            <Segmented
              label="Product type"
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "Physical", label: "Physical" },
                { value: "Service", label: "Service" },
                { value: "Digital", label: "Digital" },
              ]}
            />
          )}
        />
      )}
    </FieldShell>
  )
  const summaryField = (
    <TextField
      label="Summary"
      optional
      placeholder="One line shown on product cards"
      error={errors.shortDescription?.message}
      {...register("shortDescription")}
    />
  )
  const descriptionField = (
    <div data-guide={G.formDescription}>
      <RichField label="Description">
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <RichTextEditor key={round} label="Description" value={field.value} onChange={field.onChange} placeholder="Everything a shopper should know: features, condition, what's in the box…" />
          )}
        />
      </RichField>
    </div>
  )
  const labelFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground/85">Badges</legend>
        <Controller control={control} name="badges" render={({ field }) => <BadgePicker value={field.value} onChange={field.onChange} />} />
      </fieldset>
      <SelectField
        label="Tag"
        options={[{ code: "", name: tags.isPending ? "Loading tags…" : "No tag" }, ...(tags.data ?? []).map((t) => ({ code: String(t.id), name: t.name }))]}
        {...register("tag")}
      />
    </div>
  )
  const auctionNotice = inAuction && (
    <Notice icon={<Gavel />}>
      {product.auction ? (
        <>
          In the auction <strong>“{product.auction.auction_name}”</strong>. The price below is its starting bid; manage bidding from Auctions.
        </>
      ) : (
        "Waiting for the next automatic auction. The price below is its starting bid."
      )}
    </Notice>
  )
  const saleModeFields = !product && (
    <>
      <FieldShell label="How it's sold">
        {() => (
          <Controller
            control={control}
            name="saleMode"
            render={({ field }) => (
              <Segmented
                label="How it's sold"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: "Sale", label: "Buy It Now" },
                  { value: "Auction", label: "Auction" },
                ]}
              />
            )}
          />
        )}
      </FieldShell>
      {saleMode === "Auction" && (
        <div className="space-y-3 rounded-xl border border-primary/20 bg-secondary/50 p-4">
          {canReadAuctions && (
            <SelectField
              label="Auction"
              options={[
                { code: "", name: auctions.isPending ? "Loading auctions…" : "Not in an auction yet" },
                ...(auctions.data ?? []).map((a) => ({ code: String(a.id), name: a.title })),
              ]}
              {...register("auction")}
            />
          )}
          <Controller
            control={control}
            name="auctionQueue"
            render={({ field }) => (
              <ToggleRow
                label="Add to the next automatic auction"
                hint="If no auction is picked, the product waits here until the next one is created."
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
      )}
    </>
  )
  const priceField = (
    <TextField
      label={saleMode === "Auction" ? "Starting bid (USD)" : "Price (USD)"}
      data-guide={G.formPrice}
      inputMode="decimal"
      placeholder="0.00"
      error={errors.price?.message}
      {...register("price")}
    />
  )
  const costField = (
    <TextField
      label="Cost (USD)"
      optional
      inputMode="decimal"
      placeholder="What you paid"
      error={errors.cost?.message}
      hint={margin !== null ? `Private. Margin ${formatPrice(Math.round(margin * 100) / 100)} per sale.` : "Private, used for profit reports."}
      {...register("cost")}
    />
  )
  const salePriceFields = saleMode === "Sale" && (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-accent/10 text-brand-accent-ink">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="text-sm">
          <p className="font-semibold">Sale price</p>
          <p className="text-muted-foreground">10% off or more puts it in the homepage's Flash deals.</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Discount (%)" optional inputMode="numeric" placeholder="e.g. 15" error={errors.discount?.message} {...register("discount")} />
        <TextField label="Sale ends" type="datetime-local" hint="Needed with a discount." error={errors.discountEnd?.message} {...register("discountEnd")} />
      </div>
      {salePrice !== null && (
        <p className="text-sm">
          Shoppers pay <strong className="tabular-nums">{formatPrice(Math.round(salePrice * 100) / 100)}</strong>{" "}
          <s className="text-muted-foreground tabular-nums">{formatPrice(Number(price))}</s>
        </p>
      )}
    </div>
  )
  const codeFields = physical && (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        label="Barcode (GTIN)"
        optional
        inputMode="numeric"
        placeholder="e.g. 0812674026123"
        hint="The UPC or EAN under the box's barcode. Helps the product show up in Google Shopping."
        error={errors.gtin?.message}
        {...register("gtin")}
      />
      <TextField
        label="Maker's part number (MPN)"
        optional
        placeholder="e.g. 900-1G136-2530-000"
        hint="The manufacturer's model or part number."
        {...register("mpn")}
      />
    </div>
  )
  const orderFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="SKU" optional placeholder="e.g. COR-K70-RGB" {...register("sku")} />
      <TextField
        label="Most per order"
        optional
        inputMode="numeric"
        placeholder="No limit"
        error={errors.maxPerOrder?.message}
        {...register("maxPerOrder")}
      />
    </div>
  )
  const trackStockField = (
    <Controller
      control={control}
      name="trackStock"
      render={({ field }) => (
        <ToggleRow label="Count stock" hint="Off for made-to-order items: they never sell out." checked={field.value} onChange={field.onChange} />
      )}
    />
  )
  const stockField = (
    <div data-guide={G.formStock}>
      <StockField register={register} control={control} errors={errors} />
    </div>
  )
  const weightField = (label: string, hint?: string) => (
    <TextField label={label} hint={hint} data-guide={G.formWeight} inputMode="decimal" error={errors.shipWeight?.message} {...register("shipWeight")} />
  )
  const sizeFields = (
    <>
      <TextField label="Length (in)" inputMode="decimal" error={errors.shipLength?.message} {...register("shipLength")} />
      <TextField label="Width (in)" inputMode="decimal" error={errors.shipWidth?.message} {...register("shipWidth")} />
      <TextField label="Height (in)" inputMode="decimal" error={errors.shipHeight?.message} {...register("shipHeight")} />
    </>
  )
  const packingField = (
    <TextField label="Packing notes" optional placeholder="e.g. Ships from the Dallas warehouse, fragile" {...register("shipNotes")} />
  )
  const deliveryFields = (part: "time" | "extra" | "all") => (
    <DeliveryFields
      part={part}
      register={register}
      control={control}
      errors={errors}
      setValue={(v) => setValue("deliveryTime", v, { shouldValidate: true })}
      required={productType === "Service"}
    />
  )
  const specFields = (
    <SpecRows control={control} register={register} errors={errors} />
  )
  const coinFacts = (
    <div className="grid grid-cols-2 gap-4">
      <TextField label="Year" optional inputMode="numeric" error={errors.year?.message} {...register("year")} />
      <TextField label="Weight (g)" optional inputMode="decimal" error={errors.weight?.message} {...register("weight")} />
      <TextField label="Metal" optional placeholder="e.g. Silver .999" {...register("metal")} />
      <SelectField
        // Again once the list is in, so the saved country shows
        key={countries.data ? "countries" : "loading"}
        label="Country"
        options={[{ code: "", name: countries.isPending ? "Loading countries…" : "Not set" }, ...(countries.data ?? []).map((c) => ({ code: String(c.id), name: c.name }))]}
        {...register("country")}
      />
    </div>
  )
  const coinPhotosField = (
    <div data-guide={G.formPhotos}>
      <CoinPhotos
        value={{ front, back, side, gallery }}
        onChange={(next) => (["front", "back", "side", "gallery"] as const).forEach((key) => setValue(key, next[key], { shouldDirty: true, shouldValidate: key === "gallery" && !!errors.gallery }))}
        onBusyChange={setUploading}
        error={errors.gallery?.message && "Add a front photo."}
      />
    </div>
  )
  const spinSection = coin && (
    <Section icon={<Rotate3d />} title="Spinning coin" summary={front ? "Live preview, photo fit, edge, look and GIF" : "Add the front photo first"} lazy>
      <SpinPanel front={front?.image} back={back?.image} side={side?.image} title={title} value={spin} onChange={(next) => setValue("spin", next, { shouldDirty: true })} />
    </Section>
  )
  const historyFields = (
    <>
      <RichField label="Historical significance">
        <Controller
          control={control}
          name="history"
          render={({ field }) => <RichTextEditor key={round} label="Historical significance" value={field.value} onChange={field.onChange} placeholder="Where it comes from and why it matters" />}
        />
      </RichField>
      <RichField label="Collector notes">
        <Controller
          control={control}
          name="collectorNotes"
          render={({ field }) => <RichTextEditor key={round} label="Collector notes" value={field.value} onChange={field.onChange} placeholder="Grade, mintage, condition notes" />}
        />
      </RichField>
    </>
  )
  const coinSection = coin && (
    <>
      <Section icon={<Coins />} title="Coin details" summary="Year, metal, country, history and the spin photos" defaultOpen invalid={has("year", "weight")}>
        {coinFacts}
        <div>
          <p className="text-sm font-medium text-foreground/85">Spin viewer photos</p>
          <p className="mb-3 text-[0.8rem] text-muted-foreground">Straight-on, centred photos on a plain background. The edge photo is optional.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {([["front", "Front"], ["back", "Back"], ["side", "Edge"]] as const).map(([faceName, faceLabel]) => (
              <Controller
                key={faceName}
                control={control}
                name={faceName}
                render={({ field }) => (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">{faceLabel}</p>
                    <ImageDropzone<Photo>
                      value={field.value ? [field.value] : []}
                      onChange={(list) => field.onChange(list[0] ?? null)}
                      upload={uploadProductPhoto}
                      urlOf={(p) => p.image}
                      keyOf={(p) => p.id}
                      max={1}
                      showMain={false}
                      label={`${faceLabel.toLowerCase()} photo`}
                    />
                  </div>
                )}
              />
            ))}
          </div>
        </div>
        {historyFields}
      </Section>
      {spinSection}
    </>
  )
  const publishedField = (
    <div data-guide={G.formVisible}>
      <Controller
        control={control}
        name="published"
        render={({ field }) => (
          <ToggleRow label="Show on the store" hint="Off keeps it as a draft: only the admin can see it." checked={field.value} onChange={field.onChange} />
        )}
      />
    </div>
  )
  const homeFields = (
    <Controller
      control={control}
      name="showInHero"
      render={({ field }) => (
        <div className="space-y-2.5">
          <ToggleRow
            label="Show in the homepage hero"
            hint="The hero rotates through up to 10 picks, in their order. The first is the product of the week; a new pick goes to the end."
            checked={field.value}
            onChange={(on) => {
              if (on && heroFull) return setAskReplace(true)
              if (!on) setHeroReplace(null)
              field.onChange(on)
            }}
          />
          {field.value && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-4 py-2.5 text-sm">
              <span>
                {heroPosition ? (
                  <>
                    Position <strong className="font-price">{heroPosition}</strong> of {heroCount} in the hero
                    {heroPosition === 1 ? ": the product of the week" : ""}
                  </>
                ) : (
                  <>
                    Goes to the end: position <strong className="font-price">{heroCount + 1 - (heroReplace ? 1 : 0)}</strong> of {heroCount + 1 - (heroReplace ? 1 : 0)}
                    {heroReplace ? `, replacing ${heroPicks.find((p) => p.id === heroReplace)?.title ?? "a pick"}` : ""}
                  </>
                )}
              </span>
              <Button type="button" size="sm" variant="outline" className="h-8 bg-card" asChild>
                <Link to="/admin/settings?tab=homepage">
                  <ArrowUpDown className="size-3.5" aria-hidden /> Change order
                </Link>
              </Button>
            </div>
          )}
          {field.value && heroProblems.length > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-warning/10 px-4 py-2.5 text-sm text-warning-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Customers won't see it in the hero until this is fixed: {heroProblems.join(" · ")}.</span>
            </p>
          )}
          <HeroReplaceDialog
            open={askReplace}
            adding={title || (coins ? "This coin" : "This product")}
            picks={heroPicks}
            max={heroMax}
            onCancel={() => setAskReplace(false)}
            onReplace={(id) => {
              setHeroReplace(id)
              setAskReplace(false)
              field.onChange(true)
            }}
          />
        </div>
      )}
    />
  )

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="flex h-full min-h-0 flex-col">
      <LeaveGuard when={isDirty || uploading} />
      <SheetHeader className="border-b px-6 py-4 pr-14">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <SheetTitle className="font-heading text-xl font-extrabold">{`${product ? "Edit" : "Add"} ${coins ? "coin" : "product"}`}</SheetTitle>
          {product && <ProductStatePill state={!published ? "Hidden" : inAuction ? "In auction" : product.status === "Processed" ? "Sold" : "For sale"} />}
        </div>
        <SheetDescription className="flex flex-wrap items-center gap-x-3">
          {product ? (
            <>
              <span className="truncate">{product.title}</span>
              <Link to={`/product/${product.slug}`} target="_blank" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                Preview in store <ExternalLink className="size-3.5" aria-hidden />
              </Link>
              {canReadLog && (
                <Link to={historyHref("product", product.id)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  History <History className="size-3.5" aria-hidden />
                </Link>
              )}
            </>
          ) : (
            `A ${coins ? "front photo, title" : "photo, title, category"} and price are all you need. Everything else is optional.`
          )}
        </SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-muted/30 px-4 py-4 sm:px-6">
        {coinLayout ? (
          <>
            {!product && <CoinTemplateButton onPick={(template) => void applyTemplate(template)} />}
            <Card>{coinPhotosField}</Card>
            <Card>
              {titleField}
              {categories.filter(isCoinCategory).length > 1 && categoryField}
              {coinFacts}
              {descriptionField}
            </Card>
            <Card>
              {auctionNotice}
              {saleModeFields}
              {priceField}
              {physical && stockField}
              {physical && weightField("Packed weight (oz)", "With the box and packing. 16 oz is 1 lb. Needed to buy a shipping label.")}
              {!physical && deliveryFields("time")}
              {publishedField}
            </Card>
            {spinSection}
            <Section icon={<BookOpen />} title="History and collector notes" summary="Shown on the coin's page">
              {historyFields}
            </Section>
            <div data-guide={G.formMore}>
              <Section
                icon={<SlidersHorizontal />}
                title="More options"
                summary="Sale price, cost, tag, parcel size, homepage and more"
                invalid={has("slug", "shortDescription", "cost", "discount", "discountEnd", "maxPerOrder", "gtin", "shipLength", "shipWidth", "shipHeight", "specs", "heroOrder")}
              >
                <Group title="Price">
                  {salePriceFields}
                  {costField}
                  {orderFields}
                </Group>
                <Group title="About the coin">
                  {labelFields}
                  {summaryField}
                  {linkField}
                  {categories.filter(isCoinCategory).length <= 1 && categoryField}
                  {typeField}
                  {brandField}
                </Group>
                {physical && (
                  <Group title="Stock and parcel">
                    {trackStockField}
                    <div className="grid grid-cols-3 gap-3">{sizeFields}</div>
                    {packingField}
                    {codeFields}
                  </Group>
                )}
                <Group title="Specs">{specFields}</Group>
                <Group title="Homepage">{homeFields}</Group>
              </Section>
            </div>
          </>
        ) : simple ? (
          <>
            <Card>{photosField}</Card>
            <Card>
              {titleField}
              {categoryField}
              {descriptionField}
            </Card>
            <Card>
              {auctionNotice}
              {priceField}
              {physical ? (
                <>
                  {stockField}
                  {weightField("Packed weight (oz)", "With the box and packing. 16 oz is 1 lb. Needed to buy a shipping label.")}
                </>
              ) : (
                deliveryFields("time")
              )}
              {publishedField}
            </Card>
            {coinSection}
            <div data-guide={G.formMore}>
              <Section
                icon={<SlidersHorizontal />}
                title="More options"
                summary="Sale price, brand, parcel size, specs and more"
                invalid={has("slug", "shortDescription", "cost", "discount", "discountEnd", "maxPerOrder", "gtin", "shipLength", "shipWidth", "shipHeight", "specs", "heroOrder")}
              >
                <Group title="How it's sold">
                  {saleModeFields}
                  {salePriceFields}
                  {costField}
                  {orderFields}
                </Group>
                <Group title="About the product">
                  {typeField}
                  {brandField}
                  {summaryField}
                  {labelFields}
                  {linkField}
                  {codeFields}
                </Group>
                {physical ? (
                  <Group title="Stock and parcel">
                    {trackStockField}
                    <div className="grid grid-cols-3 gap-3">{sizeFields}</div>
                    {packingField}
                  </Group>
                ) : (
                  <Group title="Delivery">{deliveryFields("extra")}</Group>
                )}
                <Group title="Specs">{specFields}</Group>
                <Group title="Homepage">{homeFields}</Group>
              </Section>
            </div>
          </>
        ) : (
          <>
            <Section icon={<ImageIcon />} title="Photos" summary="The first photo is the main one. Drag to reorder." defaultOpen invalid={has("gallery")}>
              {photosField}
            </Section>

            <Section icon={<Box />} title="Basics" summary="Title, category, type and descriptions" defaultOpen invalid={has("title", "slug", "category", "shortDescription")}>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                {titleField}
                {brandField}
              </div>
              {linkField}
              <div className="grid gap-4 sm:grid-cols-2">
                {categoryField}
                {typeField}
              </div>
              {summaryField}
              {descriptionField}
              {labelFields}
            </Section>

            <Section icon={<Receipt />} title="Price and selling" summary={saleMode === "Auction" ? "Sold at auction" : "Buy It Now"} defaultOpen invalid={has("price", "cost", "discount", "discountEnd", "maxPerOrder", "gtin")}>
              {auctionNotice}
              {saleModeFields}
              <div className="grid gap-4 sm:grid-cols-2">
                {priceField}
                {costField}
              </div>
              {salePriceFields}
              {codeFields}
              {orderFields}
            </Section>

            {physical ? (
              <Section icon={<Truck />} title="Stock and shipping" summary="Units in stock, parcel size for labels" defaultOpen={!product} invalid={has("stock", "shipWeight", "shipLength", "shipWidth", "shipHeight")}>
                {trackStockField}
                {stockField}
                <div>
                  <p className="mb-2 text-sm font-medium text-foreground/85">Packed parcel (for shipping labels)</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {weightField("Weight (oz)")}
                    {sizeFields}
                  </div>
                </div>
                {packingField}
              </Section>
            ) : (
              <Section icon={<ListChecks />} title="Delivery" summary="How long it takes and what's included" defaultOpen={!product} invalid={has("deliveryTime")}>
                {deliveryFields("all")}
              </Section>
            )}

            <Section icon={<ClipboardList />} title="Specs" summary="Key / value rows shown on the product page" invalid={has("specs")}>
              {specFields}
            </Section>

            {coinSection}

            <Section icon={<House />} title="Visibility and homepage" summary={published ? "Shown on the store" : "Hidden from the store"} invalid={has("heroOrder")}>
              {publishedField}
              {homeFields}
            </Section>
          </>
        )}

        {formError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/5 px-4 py-3 text-sm text-error">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {formError}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card px-6 py-4 max-sm:action-row-end">
        {errorKeys.length > 0 && (
          <p role="alert" className="mr-auto text-sm text-error">
            {errorKeys.map((key, i) => (
              <span key={key}>
                {i > 0 && (i === errorKeys.length - 1 ? " and " : ", ")}
                <button type="button" className="font-semibold underline underline-offset-2 hover:no-underline" onClick={() => focusField(key)}>
                  {FIELD_LABELS[key] ?? key}
                </button>
              </span>
            ))}{" "}
            {errorKeys.length === 1 ? "needs" : "need"} fixing
          </p>
        )}
        <Button type="button" variant="ghost" className="h-11 px-4" onClick={() => onDone()}>
          Cancel
        </Button>
        {!product && (
          <Button type="submit" data-intent="another" variant="outline" className={cn("h-11 px-4", simple && "max-sm:hidden")} disabled={isSubmitting || uploading}>
            Save and add another
          </Button>
        )}
        <Button type="submit" size="xl" data-guide={G.formSave} disabled={isSubmitting || uploading}>
          {(isSubmitting || uploading) && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {uploading ? "Adding photos…" : product ? "Save changes" : coins ? "Save coin" : "Save product"}
        </Button>
      </div>
    </form>
  )
}

function Section({
  icon,
  title,
  summary,
  defaultOpen = false,
  invalid = false,
  lazy = false,
  children,
}: {
  icon: ReactNode
  title: string
  summary: string
  defaultOpen?: boolean
  /** A field inside has an error: the section opens so it can be fixed */
  invalid?: boolean
  /** Not made until it's opened (the spinning preview draws all the time) */
  lazy?: boolean
  children: ReactNode
}) {
  const [toggled, setOpen] = useState(defaultOpen)
  const open = toggled || invalid
  const id = `section-${title.toLowerCase().replace(/\W+/g, "-")}`
  return (
    <section data-invalid={invalid || undefined} className={cn("rounded-2xl border bg-card shadow-soft", invalid && "border-error/40")}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none sm:px-5"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary [&>svg]:size-[18px]" aria-hidden>
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading font-bold">{title}</span>
            <span className={cn("block truncate font-sans text-xs font-normal tracking-normal", invalid ? "font-medium text-error" : "text-muted-foreground")}>{invalid ? "Needs attention" : summary}</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </h3>
      {/* Kept mounted when closed so a hidden field's error still blocks saving and the section can be opened to fix it */}
      <div id={id} hidden={!open} className="space-y-4 border-t px-4 pt-4 pb-5 sm:px-5">
        {(!lazy || open) && children}
      </div>
    </section>
  )
}

/** A plain block of the simple form */
function Card({ children }: { children: ReactNode }) {
  return <div className="space-y-4 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">{children}</div>
}

/** A titled group inside "More options" */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 border-t pt-5 first:border-t-0 first:pt-0">
      <h4 className="font-heading text-sm font-bold">{title}</h4>
      {children}
    </div>
  )
}

function RichField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
        {label}
        <span className="text-xs font-normal text-muted-foreground">Optional</span>
      </p>
      {children}
    </div>
  )
}

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid h-11 rounded-lg bg-muted p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("rounded-md text-sm font-medium text-muted-foreground transition-colors", value === o.value && "bg-card text-foreground shadow-sm")}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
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

function Notice({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-secondary/60 px-4 py-3 text-sm">
      <span className="mt-0.5 text-primary [&>svg]:size-4" aria-hidden>
        {icon}
      </span>
      <p>{children}</p>
    </div>
  )
}

function BadgePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const options = [...BADGES, ...value.filter((b) => !BADGES.includes(b))]
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((b) => {
        const on = value.includes(b)
        return (
          <button
            key={b}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== b) : [...value, b])}
            className={cn(
              "h-8 rounded-full border px-3 text-xs font-semibold transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50",
            )}
          >
            {b}
          </button>
        )
      })}
    </div>
  )
}

type FieldsProps = { register: UseFormRegister<ProductFormValues>; control: Control<ProductFormValues>; errors: FieldErrors<ProductFormValues> }

function StockField({ register, control, errors }: FieldsProps) {
  const track = useWatch({ control, name: "trackStock" })
  if (!track) return null
  return <TextField label="Units in stock" inputMode="numeric" wrapperClassName="sm:max-w-[50%]" error={errors.stock?.message} {...register("stock")} />
}

function DeliveryFields({ part, register, control, errors, setValue, required }: FieldsProps & { part: "time" | "extra" | "all"; setValue: (v: string) => void; required: boolean }) {
  const deliveryTime = useWatch({ control, name: "deliveryTime" })
  const included = useFieldArray({ control, name: "included" })
  return (
    <>
      {part !== "extra" && (
        <div className="space-y-2">
          <TextField label="Delivery time" optional={!required} placeholder="e.g. 7 days" error={errors.deliveryTime?.message} {...register("deliveryTime")} />
          <div className="flex flex-wrap gap-2" aria-label="Quick delivery times">
            {DELIVERY_PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setValue(d)}
                className={cn("h-8 rounded-full border px-3 text-sm transition-colors", deliveryTime === d ? "border-primary bg-secondary text-secondary-foreground" : "hover:border-primary/50")}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
      {part !== "time" && (
        <>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-foreground/85">What's included</legend>
            <ul className="space-y-2">
              {included.fields.map((f, i) => (
                <li key={f.id} className="flex gap-2">
                  <label className="sr-only" htmlFor={`included-${f.id}`}>
                    Included item {i + 1}
                  </label>
                  <input id={`included-${f.id}`} placeholder="e.g. 5 pages" className={cn(inputClass, "flex-1")} {...register(`included.${i}.value`)} />
                  <Button type="button" variant="ghost" size="icon-xl" onClick={() => included.remove(i)} aria-label={`Remove included item ${i + 1}`}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <Button type="button" variant="ghost" className="mt-1 h-9 gap-1.5 text-primary" onClick={() => included.append({ value: "" })}>
              <Plus className="size-4" aria-hidden /> Add item
            </Button>
          </fieldset>
          <FieldShell label="Kick-off notes" optional hint="Shown to the team after an order: what to ask the customer, when to call.">
            {({ id, describedBy }) => <textarea id={id} aria-describedby={describedBy} rows={3} className={cn(inputClass, "h-auto py-2.5 leading-relaxed")} {...register("kickoffNotes")} />}
          </FieldShell>
        </>
      )}
    </>
  )
}

function SpecRows({ control, register, errors }: FieldsProps) {
  const specs = useFieldArray({ control, name: "specs" })
  return (
    <fieldset>
      <legend className="sr-only">Specs</legend>
      {specs.fields.length === 0 && <p className="mb-2 text-sm text-muted-foreground">No specs yet. Add rows like “Memory: 16 GB”.</p>}
      <ul className="space-y-2">
        {specs.fields.map((f, i) => (
          <li key={f.id} className="flex gap-2">
            <label className="sr-only" htmlFor={`spec-label-${f.id}`}>
              Spec {i + 1} name
            </label>
            <input
              id={`spec-label-${f.id}`}
              placeholder="Name, e.g. Memory"
              aria-invalid={!!errors.specs?.[i]?.label}
              className={cn(inputClass, "flex-1")}
              {...register(`specs.${i}.label`)}
            />
            <label className="sr-only" htmlFor={`spec-value-${f.id}`}>
              Spec {i + 1} value
            </label>
            <input id={`spec-value-${f.id}`} placeholder="Value, e.g. 16 GB" className={cn(inputClass, "flex-1")} {...register(`specs.${i}.value`)} />
            <Button type="button" variant="ghost" size="icon-xl" onClick={() => specs.remove(i)} aria-label={`Remove spec ${i + 1}`}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" className="mt-1 h-9 gap-1.5 text-primary" onClick={() => specs.append({ label: "", value: "" })}>
        <Plus className="size-4" aria-hidden /> Add spec
      </Button>
    </fieldset>
  )
}
