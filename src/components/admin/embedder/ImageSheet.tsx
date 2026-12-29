import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ImagePlus, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { useAdminMutation } from "@/lib/admin/query"
import { ACCEPTED_IMAGES, EBAY_NOTE, IMAGES_KEY, MAX_IMAGE_MB, checkImageFile, isEbayLink, isHeic, readLink, saveImage, type EmbedderImage } from "@/lib/admin/embedder"
import { cn } from "@/lib/utils"

const schema = z.object({
  name: z.string().trim().min(1, "Give the product a name.").max(105, "Keep it under 105 characters."),
  price: z
    .string()
    .trim()
    .min(1, "Add a price.")
    .refine((v) => /^\d{1,5}(\.\d{1,2})?$/.test(v), "Use a price like 99.99 (up to 99999.99)."),
  description: z.string().trim().max(255, "Keep it under 255 characters."),
  tag: z.string().trim().max(55, "Keep it under 55 characters."),
  link: z.string().superRefine((v, ctx) => {
    const { error } = readLink(v)
    if (error) ctx.addIssue({ code: "custom", message: error })
  }),
})
type Values = z.infer<typeof schema>

/** Upload a product image to host, or edit one (a new file replaces the image and its code). */
export function ImageSheet({ image, onClose }: { image: EmbedderImage | "new" | null; onClose: () => void }) {
  const editing = image !== null && image !== "new" ? image : null
  return (
    <DetailSheet
      open={image !== null}
      onOpenChange={(o) => !o && onClose()}
      title={editing ? "Edit image" : "Upload image"}
      description={editing ? (editing.name ?? editing.filename) : "Hosted on our server, ready to use in emails and on other websites."}
    >
      {image !== null && <ImageForm key={editing?.id ?? "new"} image={editing} onDone={onClose} />}
    </DetailSheet>
  )
}

function ImageForm({ image, onDone }: { image: EmbedderImage | null; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: image?.name ?? "",
      price: image ? String(Number(image.price).toFixed(2)) : "",
      description: image?.description ?? "",
      tag: image?.tag ?? "",
      link: image?.link ?? "",
    },
  })
  const { link } = readLink(useWatch({ control, name: "link" }))
  const save = useAdminMutation(
    (v: Values) => {
      const body = new FormData()
      body.append("name", v.name)
      body.append("price", v.price)
      body.append("description", v.description)
      body.append("tag", v.tag)
      body.append("link", readLink(v.link).link)
      if (file) body.append("image", file)
      return saveImage(body, image?.id)
    },
    { invalidate: [IMAGES_KEY], onSuccess: onDone },
  )

  const submit = handleSubmit((v) => {
    if (!image && !file) {
      setFileError("Choose an image to upload.")
      return
    }
    save.mutate(v)
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <ImagePicker file={file} currentUrl={image?.image} error={fileError} onPick={(f, err) => (setFile(f), setFileError(err))} />
      <TextField label="Name" {...register("name")} error={errors.name?.message} placeholder="NVIDIA GeForce RTX 5090 32GB" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Price (USD)" inputMode="decimal" {...register("price")} error={errors.price?.message} placeholder="1999.00" />
        <TextField label="Tag" optional {...register("tag")} error={errors.tag?.message} placeholder="10% off, Last one" />
      </div>
      <TextField
        label="Link"
        optional
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        {...register("link")}
        error={errors.link?.message}
        placeholder="https://www.ebay.com/itm/123"
        hint={link && !isEbayLink(link) ? EBAY_NOTE : "Where people go when they click the image: an eBay listing, your store, any https page."}
      />
      <div className="space-y-1.5">
        <label htmlFor="embed-description" className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
          Description <span className="text-xs font-normal text-muted-foreground">Optional</span>
        </label>
        <textarea
          id="embed-description"
          rows={3}
          {...register("description")}
          aria-invalid={errors.description ? true : undefined}
          placeholder="A line or two shown under the name on the card."
          className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[0.95rem] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive"
        />
        {errors.description && <p className="text-xs text-error">{errors.description.message}</p>}
      </div>
      <div className="flex justify-end gap-2 max-sm:action-row-end pt-2">
        <Button type="button" variant="outline" size="xl" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {image ? "Save changes" : "Upload image"}
        </Button>
      </div>
    </form>
  )
}

/** One image: drop it or browse. JPG, PNG, WebP, GIF (animations kept) and HEIC (stored as a JPEG). */
function ImagePicker({
  file,
  currentUrl,
  error,
  onPick,
}: {
  file: File | null
  currentUrl?: string
  error: string | null
  onPick: (file: File | null, error: string | null) => void
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const heic = file ? isHeic(file) : false
  // Browsers can't show HEIC, so that gets a placeholder; the server turns it into a JPEG
  const preview = useMemo(() => (file && !heic ? URL.createObjectURL(file) : null), [file, heic])
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  const take = (files: FileList | null) => {
    const picked = files?.[0]
    if (!picked) return
    const problem = checkImageFile(picked)
    onPick(problem ? null : picked, problem)
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    take(e.dataTransfer.files)
  }
  const shown = preview ?? (!file ? currentUrl : undefined)

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground/85">Image</p>
      <div
        onDragOver={(e) => (e.preventDefault(), setDragging(true))}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative overflow-hidden rounded-2xl border-2 border-dashed transition-colors",
          dragging ? "border-primary bg-primary/5" : error ? "border-error/60" : "border-border",
        )}
      >
        {shown || heic ? (
          <div className="flex items-center gap-4 p-3">
            <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-lavender">
              {shown ? (
                <img src={shown} alt="" className="size-full object-contain" />
              ) : (
                <span className="px-2 text-center text-[11px] font-bold tracking-wide text-brand-deep uppercase">HEIC photo</span>
              )}
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-semibold">{file?.name ?? "Current image"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {file
                  ? heic
                    ? "iPhone photo: it's saved as a JPEG so every browser and mail app can show it."
                    : `${(file.size / 1024 / 1024).toFixed(2)} MB${/gif$/i.test(file.type) ? " · animation kept" : ""}`
                  : "Choose a new file to replace it. The HTML code updates too."}
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-2.5" onClick={() => inputRef.current?.click()}>
                <RefreshCw data-icon="inline-start" /> {file || currentUrl ? "Choose another" : "Choose"}
              </Button>
            </div>
          </div>
        ) : (
          <label htmlFor={inputId} className="flex cursor-pointer flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ImagePlus className="size-6" aria-hidden />
            </span>
            <span className="text-sm font-semibold">Drop an image or browse</span>
            <span className="text-xs text-muted-foreground">JPG, PNG, WebP, GIF or HEIC, up to {MAX_IMAGE_MB} MB</span>
          </label>
        )}
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGES}
          className="sr-only"
          onChange={(e) => {
            take(e.target.files)
            e.target.value = ""
          }}
        />
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  )
}
