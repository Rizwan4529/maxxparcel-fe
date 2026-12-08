import { useId, useRef, useState, type DragEvent } from "react"
import { ImagePlus, Star, X } from "lucide-react"
import { imageAt } from "@/data/unsplash"
import { cn } from "@/lib/utils"

type ImageDropzoneProps = {
  value: string[]
  onChange: (images: string[]) => void
  max?: number
}

/**
 * Drag-and-drop image picker. Preview only: files become object URLs in the
 * browser and are never uploaded. The first image is the main product image.
 */
export function ImageDropzone({ value, onChange, max = 6 }: ImageDropzoneProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return
    const images = [...files].filter((f) => f.type.startsWith("image/"))
    if (images.length < files.length) setError("Only image files can be added (JPG, PNG, WebP, GIF).")
    else setError(null)
    const room = max - value.length
    if (images.length > room) setError(`You can add up to ${max} images.`)
    const urls = images.slice(0, Math.max(0, room)).map((f) => URL.createObjectURL(f))
    if (urls.length) onChange([...value, ...urls])
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const makeMain = (i: number) => onChange([value[i], ...value.filter((_, idx) => idx !== i)])

  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
          dragging ? "border-primary bg-secondary" : "border-input hover:border-primary/60 hover:bg-muted/50",
        )}
      >
        <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
          <ImagePlus className="size-5" aria-hidden />
        </span>
        <span className="text-sm font-semibold">
          {dragging ? "Drop to add images" : "Drag images here, or click to browse"}
        </span>
        <span className="text-xs text-muted-foreground">
          Up to {max} images. The first one is the main image. Previews only, nothing is uploaded.
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ""
          }}
        />
      </label>
      {error && (
        <p className="text-[0.8rem] text-destructive" role="alert">
          {error}
        </p>
      )}

      {value.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6" aria-label="Product images">
          {value.map((src, i) => (
            <li key={src} className="group relative aspect-square overflow-hidden rounded-xl border bg-muted">
              <img src={imageAt(src, 200)} alt={`Product image ${i + 1}${i === 0 ? " (main)" : ""}`} className="size-full object-cover" />
              {i === 0 ? (
                <span className="absolute bottom-1 left-1 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">Main</span>
              ) : (
                <button
                  type="button"
                  onClick={() => makeMain(i)}
                  aria-label={`Make image ${i + 1} the main image`}
                  className="absolute bottom-1 left-1 grid size-7 place-items-center rounded-md bg-white/90 text-ink opacity-100 shadow-sm transition-opacity hover:bg-white focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
                >
                  <Star className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove image ${i + 1}`}
                className="absolute top-1 right-1 grid size-7 place-items-center rounded-md bg-white/90 text-ink shadow-sm hover:bg-white"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
