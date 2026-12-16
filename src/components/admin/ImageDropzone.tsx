import { useEffect, useId, useRef, useState, type DragEvent } from "react"
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Star, X } from "lucide-react"
import { uploadImage } from "@/lib/admin/api"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

type ImageDropzoneProps = {
  /** Image URLs in order; the first is the main image */
  value: string[]
  onChange: (images: string[]) => void
  max?: number
  /** Uploads one file and returns its URL (default: misc/v1/upload/image/) */
  upload?: (file: File) => Promise<string>
  label?: string
}

const MAX_MB = 10

/**
 * Drag-and-drop image uploader: files upload as soon as they're dropped, then can be reordered (drag, or the arrow
 * buttons for keyboards), made the main image or removed.
 */
export function ImageDropzone({ value, onChange, max = 8, upload = uploadImage, label = "Photos" }: ImageDropzoneProps) {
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

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const images = [...files].filter((f) => f.type.startsWith("image/"))
    const tooBig = images.filter((f) => f.size > MAX_MB * 1024 * 1024)
    const room = max - value.length - uploading
    const queue = images.filter((f) => !tooBig.includes(f)).slice(0, Math.max(0, room))
    setError(
      images.length < files.length
        ? "Only image files can be added (JPG, PNG, WebP)."
        : tooBig.length
          ? `Images must be under ${MAX_MB} MB.`
          : images.length > room
            ? `You can add up to ${max} images.`
            : null,
    )
    setUploading((n) => n + queue.length)
    for (const file of queue) {
      try {
        const url = await upload(file)
        latest.current = [...latest.current, url]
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
        <span className="text-sm font-semibold">{uploading ? `Uploading ${uploading}…` : `Drop ${label.toLowerCase()} here or browse`}</span>
        <span className="text-xs text-muted-foreground">
          JPG, PNG or WebP, up to {MAX_MB} MB · {value.length}/{max}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            void addFiles(e.target.files)
            e.target.value = ""
          }}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}

      {value.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label={`${label}, in order`}>
          {value.map((src, i) => (
            <li
              key={`${src}-${i}`}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragEnd={() => setDragIndex(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (dragIndex !== null) move(dragIndex, i)
                setDragIndex(null)
              }}
              className={cn(
                "group relative aspect-square cursor-grab overflow-hidden rounded-xl border bg-muted active:cursor-grabbing",
                i === 0 && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                dragIndex === i && "opacity-40",
              )}
            >
              <img src={src} alt={`${label} ${i + 1}`} className="size-full object-cover" draggable={false} />
              {i === 0 && (
                <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                  <Star className="size-3 fill-current" aria-hidden /> Main
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove image ${i + 1}`}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              >
                <X className="size-3.5" />
              </button>
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Move image ${i + 1} earlier`}
                  className="grid size-7 place-items-center rounded-full bg-black/60 text-white disabled:invisible"
                >
                  <ChevronLeft className="size-4" />
                </button>
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => move(i, 0)}
                    className="rounded-full bg-black/60 px-2 text-[11px] font-semibold text-white"
                  >
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === value.length - 1}
                  aria-label={`Move image ${i + 1} later`}
                  className="grid size-7 place-items-center rounded-full bg-black/60 text-white disabled:invisible"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
