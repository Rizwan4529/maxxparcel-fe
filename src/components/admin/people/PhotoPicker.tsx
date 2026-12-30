import { useEffect, useId, useMemo, useRef } from "react"
import { Camera, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { PersonAvatar } from "@/components/admin/people/PeopleBits"

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ["image/jpeg", "image/png", "image/webp"]

/**
 * A profile photo: the current picture (or initials), Choose / Remove buttons and a local preview of the new file.
 * value: a File to upload, "" to remove the photo, or null for no change.
 */
export function PhotoPicker({ name, current, value, onChange }: { name: string; current: string | null; value: File | "" | null; onChange: (v: File | "" | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const preview = useMemo(() => (value instanceof File ? URL.createObjectURL(value) : null), [value])
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  const shown = value instanceof File ? preview : value === "" ? null : current

  const pick = (file: File | undefined) => {
    if (!file) return
    if (!TYPES.includes(file.type)) return void toast.error("Use a JPG, PNG or WebP picture")
    if (file.size > MAX_BYTES) return void toast.error("The picture must be 5 MB or smaller")
    onChange(file)
  }

  return (
    <div className="flex items-center gap-4">
      <PersonAvatar name={name || "?"} src={shown} size="xl" className="ring-1 ring-border" />
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} aria-describedby={`${id}-hint`}>
            <Camera data-icon="inline-start" /> {shown ? "Change photo" : "Add photo"}
          </Button>
          {shown && (
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onChange(current ? "" : null)}>
              <Trash2 data-icon="inline-start" /> Remove
            </Button>
          )}
        </div>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          JPG, PNG or WebP, up to 5 MB. A square picture looks best.
        </p>
      </div>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ""
        }}
      />
    </div>
  )
}
