import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Images, Loader2 } from "lucide-react"
import { ImageDropzone } from "@/components/admin/ImageDropzone"
import { uploadProductPhoto, type Photo } from "@/lib/admin/catalogue"
import { errorMessage } from "@/lib/api"

export type CoinPhotoSet = { front: Photo | null; back: Photo | null; side: Photo | null; gallery: Photo[] }

const FACES = [
  ["front", "Front"],
  ["back", "Back"],
  ["side", "Edge"],
] as const
const MAX_EXTRA = 12
const MAX_MB = 10
const slotName = (index: number) => FACES[index]?.[1] ?? `Extra ${index - FACES.length + 1}`

/** A coin's photos: all picked at once in order (front, back, edge, extras), or one by one. */
export function CoinPhotos({ value, onChange, onBusyChange, error }: { value: CoinPhotoSet; onChange: (next: CoinPhotoSet) => void; onBusyChange: (busy: boolean) => void; error?: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [note, setNote] = useState<string | null>(null)
  /** Photo ids of the last pick, whose order can still be fixed */
  const [picked, setPicked] = useState<Photo[]>([])
  const [slotsBusy, setSlotsBusy] = useState<Record<string, boolean>>({})
  const busy = progress !== null || Object.values(slotsBusy).some(Boolean)
  useEffect(() => {
    onBusyChange(busy)
  }, [busy, onBusyChange])

  /** Photos in order into their places; places the pick doesn't reach keep what they have */
  const place = (photos: Photo[]) => {
    setPicked(photos)
    const [front, back, side, ...extras] = photos
    onChange({ front: front ?? value.front, back: back ?? value.back, side: side ?? value.side, gallery: extras.length ? extras : value.gallery })
  }

  const pickAll = async (files: File[]) => {
    const good = files.filter((f) => f.type.startsWith("image/") && f.size <= MAX_MB * 1024 * 1024).slice(0, FACES.length + MAX_EXTRA)
    const problems = good.length < files.length ? [`${files.length - good.length} not added: use images under ${MAX_MB} MB, up to ${FACES.length + MAX_EXTRA}.`] : []
    setNote(null)
    if (!good.length) return setNote(problems[0] ?? null)
    setProgress({ done: 0, total: good.length })
    const photos: Photo[] = []
    for (const file of good) {
      try {
        photos.push(await uploadProductPhoto(file))
      } catch (e) {
        problems.push(errorMessage(e) || `${file.name} couldn't be uploaded.`)
      }
      setProgress((p) => p && { ...p, done: p.done + 1 })
    }
    setProgress(null)
    setNote(problems.join(" ") || null)
    if (photos.length) place(photos)
  }

  const move = (from: number, to: number) => {
    const next = [...picked]
    ;[next[from], next[to]] = [next[to], next[from]]
    place(next)
  }

  // The order strip stays while the places still hold that pick
  const now = [value.front, value.back, value.side, ...value.gallery].map((p) => p?.id)
  const showOrder = picked.length > 1 && picked.every((p, i) => p.id === now[i])

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={progress !== null}
        className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-input p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/50 focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:outline-none disabled:cursor-wait"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          {progress ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Images className="size-5" aria-hidden />}
        </span>
        <span className="min-w-0" aria-live="polite">
          <span className="block text-sm font-semibold">{progress ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…` : "Pick all photos at once"}</span>
          <span className="block text-xs text-muted-foreground">Choose them in this order: front, back, edge, then any extra photos.</span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        aria-label="Pick all coin photos"
        className="hidden"
        onChange={(e) => {
          void pickAll([...(e.target.files ?? [])])
          e.target.value = ""
        }}
      />
      {note && (
        <p role="alert" className="text-sm text-error">
          {note}
        </p>
      )}

      {showOrder && (
        <div className="rounded-xl border bg-muted/30 p-3">
          <p className="mb-2 text-sm">
            <span className="font-semibold">Check the order.</span> <span className="text-muted-foreground">Use the arrows to move a photo.</span>
          </p>
          <ol className="flex gap-2 overflow-x-auto pb-1">
            {picked.map((photo, i) => (
              <li key={photo.id} className="w-24 shrink-0">
                <img src={photo.image} alt={`${slotName(i)} photo`} className="aspect-square w-full rounded-lg border bg-card object-contain p-1" />
                <div className="mt-1 flex items-center justify-between">
                  <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move the ${slotName(i).toLowerCase()} photo earlier`} className="grid size-8 place-items-center rounded-lg hover:bg-muted disabled:invisible">
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-xs font-semibold">{slotName(i)}</span>
                  <button
                    type="button"
                    disabled={i === picked.length - 1}
                    onClick={() => move(i, i + 1)}
                    aria-label={`Move the ${slotName(i).toLowerCase()} photo later`}
                    className="grid size-8 place-items-center rounded-lg hover:bg-muted disabled:invisible"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FACES.map(([key, name]) => (
          <div key={key}>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">
              {name}
              {key === "side" && <span className="font-normal normal-case"> (optional)</span>}
            </p>
            <ImageDropzone<Photo>
              value={value[key] ? [value[key]] : []}
              onChange={(list) => onChange({ ...value, [key]: list[0] ?? null })}
              onBusyChange={(on) => setSlotsBusy((s) => (Boolean(s[key]) === on ? s : { ...s, [key]: on }))}
              upload={uploadProductPhoto}
              urlOf={(p) => p.image}
              keyOf={(p) => p.id}
              max={1}
              showMain={false}
              label={`${name.toLowerCase()} photo`}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Straight-on, centred photos on a plain background spin best. The front photo is the main one.</p>
      {error && (
        <p role="alert" className="text-[0.8rem] text-destructive">
          {error}
        </p>
      )}

      <ImageDropzone<Photo>
        value={value.gallery}
        onChange={(gallery) => onChange({ ...value, gallery })}
        onBusyChange={(on) => setSlotsBusy((s) => (Boolean(s.gallery) === on ? s : { ...s, gallery: on }))}
        upload={uploadProductPhoto}
        urlOf={(p) => p.image}
        keyOf={(p) => p.id}
        max={MAX_EXTRA}
        showMain={false}
        label="Extra photos"
      />
    </div>
  )
}
