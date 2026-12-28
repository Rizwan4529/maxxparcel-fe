import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Star, X } from "lucide-react"
import { uploadImage } from "@/lib/admin/api"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

type ImageDropzoneProps<T> = {
  /** Images in order; the first is the main image */
  value: T[]
  onChange: (images: T[]) => void
  max?: number
  /** Uploads one file and returns the new item (default: misc/v1/upload/image/, giving its URL) */
  upload?: (file: File) => Promise<T>
  /** The image URL of an item (default: the item itself, for plain URL lists) */
  urlOf?: (item: T) => string
  /** Unique key of an item (default: its URL) */
  keyOf?: (item: T) => string | number
  /** Shown under each image, e.g. an alt text field */
  renderCaption?: (item: T, index: number) => ReactNode
  /** "Main" marks the first image; off for single-photo slots */
  showMain?: boolean
  label?: string
  /** Told while photos are still uploading, so a form can wait for them */
  onBusyChange?: (busy: boolean) => void
  /** Hint under the drop area */
  hint?: string
}

const MAX_MB = 10

/**
 * Drag-and-drop image uploader: files upload as soon as they're dropped, then can be reordered (drag, or the arrow
 * buttons for keyboards), made the main image or removed.
 */
export function ImageDropzone<T = string>({
  value,
  onChange,
  max = 8,
  upload = uploadImage as unknown as (file: File) => Promise<T>,
  urlOf = (item: T) => String(item),
  keyOf,
  renderCaption,
  showMain = true,
  label = "Photos",
  onBusyChange,
  hint,
}: ImageDropzoneProps<T>) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  // Uploads finish one by one; this keeps the latest list for each of them
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])

  const busy = uploading > 0
  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const images = [...files].filter((f) => f.type.startsWith("image/"))
    const tooBig = images.filter((f) => f.size > MAX_MB * 1024 * 1024)
    const single = max === 1
    // A single-photo slot replaces its photo instead of filling up
    const room = single ? 1 : max - value.length - uploading
    const queue = images.filter((f) => !tooBig.includes(f)).slice(0, Math.max(0, room))
    setError(
      images.length < files.length
        ? "Only image files can be added (JPG, PNG, WebP)."
        : tooBig.length
          ? `Images must be under ${MAX_MB} MB.`
          : images.length > room && !single
            ? `You can add up to ${max} images.`
            : null,
    )
    setUploading((n) => n + queue.length)
    for (const file of queue) {
      try {
        const item = await upload(file)
        latest.current = single ? [item] : [...latest.current, item]
        onChange(latest.current)
      } catch (e) {
        setError(errorMessage(e) || `${file.name} couldn't be uploaded.`)
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (dragIndex === null) void addFiles(e.dataTransfer.files)
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return
    const next = [...value]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  const fileInput = (
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      accept="image/*"
      multiple={max > 1}
      className="sr-only"
      onChange={(e) => {
        void addFiles(e.target.files)
        e.target.value = ""
      }}
    />
  )
  const errorLine = error && (
    <p role="alert" className="text-sm text-error">
      {error}
    </p>
  )

  if (max === 1) {
    const item = value[0]
    return (
      <div className="space-y-2">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "relative aspect-square overflow-hidden rounded-2xl transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
            item ? "border bg-muted" : "border-2 border-dashed",
            dragging ? "border-primary bg-secondary" : !item && "border-input hover:border-primary/60 hover:bg-muted/50",
          )}
        >
          {item ? (
            <>
              <img src={urlOf(item)} alt={label} className="size-full object-contain p-2" draggable={false} />
              {uploading > 0 && (
                <span className="absolute inset-0 grid place-items-center bg-background/70">
                  <Loader2 className="size-5 animate-spin text-primary" aria-label="Uploading" />
                </span>
              )}
              <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="cursor-pointer rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                >
                  Replace
                  {fileInput}
                </label>
                <button
                  type="button"
                  onClick={() => remove(0)}
                  aria-label={`Remove ${label.toLowerCase()}`}
                  className="grid size-7 place-items-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </>
          ) : (
            <label htmlFor={inputId} className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 px-3 text-center">
              <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
              </span>
              <span className="text-sm font-semibold">{uploading ? "Uploading…" : `Add ${label.toLowerCase()}`}</span>
              <span className="text-xs text-muted-foreground">{hint ?? (
                  <>
                    <span className="pointer-coarse:hidden">Drop it here or browse</span>
                    <span className="hidden pointer-coarse:inline">Take or choose a photo</span>
                  </>
                )}</span>
              {fileInput}
            </label>
          )}
        </div>
        {errorLine}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          if (dragIndex === null) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
          dragging ? "border-primary bg-secondary" : "border-input hover:border-primary/60 hover:bg-muted/50",
        )}
      >
        <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
          {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
        </span>
        <span className="text-sm font-semibold">{uploading ? (
            `Uploading ${uploading}…`
          ) : (
            <>
              <span className="lg:hidden pointer-coarse:inline">Add {label.toLowerCase()}</span>
              <span className="hidden lg:inline pointer-coarse:hidden">Drop {label.toLowerCase()} here or browse</span>
            </>
          )}</span>
        <span className="text-xs text-muted-foreground">
          {hint ?? `JPG, PNG or WebP, up to ${MAX_MB} MB`} · {value.length}/{max}
        </span>
        {fileInput}
      </label>

      {errorLine}

      {value.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 sm:grid-cols-4" aria-label={`${label}, in order`}>
          {value.map((item, i) => (
            <li
              key={keyOf ? keyOf(item) : `${urlOf(item)}-${i}`}
              draggable={value.length > 1}
              onDragStart={() => setDragIndex(i)}
              onDragEnd={() => setDragIndex(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (dragIndex !== null) move(dragIndex, i)
                setDragIndex(null)
              }}
              className={cn("space-y-1.5", dragIndex === i && "opacity-40")}
            >
              <div
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-xl border bg-muted",
                  value.length > 1 && "cursor-grab active:cursor-grabbing",
                  showMain && i === 0 && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                )}
              >
              <img src={urlOf(item)} alt={`${label} ${i + 1}`} className="size-full object-cover" draggable={false} />
              {showMain && i === 0 && (
                <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                  <Star className="size-3 fill-current" aria-hidden /> Main
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove image ${i + 1}`}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100"
              >
                <X className="size-3.5" />
              </button>
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Move image ${i + 1} earlier`}
                  className="grid size-7 place-items-center rounded-full bg-black/60 text-white disabled:invisible pointer-coarse:size-9"
                >
                  <ChevronLeft className="size-4" />
                </button>
                {showMain && i > 0 && (
                  <button
                    type="button"
                    onClick={() => move(i, 0)}
                    className="rounded-full bg-black/60 px-2 text-[11px] pointer-coarse:px-2.5 font-semibold text-white"
                  >
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === value.length - 1}
                  aria-label={`Move image ${i + 1} later`}
                  className="grid size-7 place-items-center rounded-full bg-black/60 text-white disabled:invisible pointer-coarse:size-9"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
              </div>
              {renderCaption?.(item, i)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
