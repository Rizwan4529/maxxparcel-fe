import { useEffect, useMemo, useRef, useState } from "react"
import { Shuffle, WandSparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { SelectField } from "@/components/checkout/Fields"
import { SpinGifMaker } from "@/components/admin/spin/SpinGifMaker"
import { SpinChoice, SpinLookControls, SpinSlider } from "@/components/admin/spin/SpinControls"
import { SpinCanvas } from "@/components/spin/SpinCanvas"
import { SPIN_BACKDROP } from "@/components/spin/SpinCardMedia"
import { useCoinSpin } from "@/hooks/use-coin-spin"
import { DEFAULT_SIDE_CROP, LOOK_KEYS, autoSideCrop, cropSideStrip, loadPhoto, type Crop, type Source, type SpinSettings } from "@/lib/coin-spin"
import { SPIN_MODES } from "@/lib/admin/settings"
import { loadBusiness } from "@/lib/content"
import { cn } from "@/lib/utils"

type Own = Record<string, unknown>

const ROTATIONS = [
  { value: 0, label: "As it is" },
  { value: 180, label: "Upside down" },
]
const percent = (n: number) => `${Math.round(n * 100)}%`

/**
 * How one coin spins: a live preview of the photos in the form, how they fit (turn, zoom, the part of the side photo
 * used for the rim), its own spin mode and look, and the GIF. Saved with the coin as `spin_settings`.
 */
export function SpinPanel({ front, back, side, title, value, onChange }: { front?: string; back?: string; side?: string; title: string; value: Own; onChange: (next: Own) => void }) {
  useEffect(() => {
    void loadBusiness()
  }, [])
  const photos = useMemo(() => ({ front, back, side }), [front, back, side])
  const { mode, settings } = useCoinSpin(value)
  const site = useCoinSpin(null)
  const [holdEdge, setHoldEdge] = useState(0)
  const update = (patch: Own) => onChange({ ...value, ...patch })
  /** A change to the rim: the preview turns the edge to the front for a moment */
  const updateEdge = (patch: Own) => {
    update(patch)
    setHoldEdge((n) => n + 1)
  }

  const ownLook = value.custom_look === true
  const setOwnLook = (on: boolean) => {
    // Starts from the store's look; switched off, the coin follows the store again
    if (on) return update({ ...Object.fromEntries(LOOK_KEYS.map((key) => [key, site.settings[key as keyof SpinSettings]])), custom_look: true })
    onChange({ ...Object.fromEntries(Object.entries(value).filter(([key]) => !LOOK_KEYS.includes(key))), custom_look: false })
  }

  if (!front) return <p className="rounded-xl bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">Add the front photo to see the coin spin.</p>

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className={cn("aspect-square overflow-hidden rounded-2xl", SPIN_BACKDROP)}>
            <SpinCanvas photos={photos} settings={settings} title={title || "This coin"} holdEdgeKey={holdEdge} />
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {mode === "off" ? "Spinning is off for this coin, so the store shows its photos only." : "Drag the coin in any direction to turn it."}
          </p>
        </div>
        <SpinGifMaker photos={photos} settings={settings} title={title} />
      </div>

      <SelectField
        label="Spinning in the store"
        value={typeof value.mode === "string" ? value.mode : ""}
        onChange={(e) => update({ mode: e.target.value })}
        options={[{ code: "", name: `Same as the store (${SPIN_MODES.find((m) => m.value === site.mode)?.label ?? "Spin on screen"})` }, ...SPIN_MODES.map((m) => ({ code: m.value, name: m.label }))]}
      />

      <div className="space-y-4">
        <h4 className="font-heading text-sm font-bold">Photo fit</h4>
        <SwitchCard
          label="Find the coin in the photos"
          hint="Cuts away a plain background around the coin. Turn it off if the coin looks cut off."
          checked={value.auto_fit !== false}
          onChange={(auto_fit) => update({ auto_fit })}
        />
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <SpinChoice label="Front photo" value={Number(value.rotate_front) || 0} options={ROTATIONS} onChange={(rotate_front) => update({ rotate_front })} />
          <SpinChoice label="Back photo" value={Number(value.rotate_back) || 0} options={ROTATIONS} onChange={(rotate_back) => update({ rotate_back })} />
          <SpinSlider label="Zoom" min={1} max={1.6} step={0.01} format={percent} value={Number(value.zoom) || 1} hint="Zoom in when there's space around the coin." onChange={(zoom) => update({ zoom })} />
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="font-heading text-sm font-bold">Edge of the coin</h4>
        {side ? (
          <SideCrop key={side} side={side} value={value} settings={settings} onChange={updateEdge} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Without an edge photo, the edge is drawn in the coin's own colour. Add an edge photo to show the real one.</p>
            <SpinChoice
              label="Drawn edge"
              value={value.edge === "reeded" ? "reeded" : "plain"}
              options={[
                { value: "plain", label: "Smooth" },
                { value: "reeded", label: "Grooved" },
              ]}
              onChange={(edge) => updateEdge({ edge })}
            />
            <p className="text-xs text-muted-foreground">Choose Grooved only if this coin really has grooves on its edge.</p>
          </>
        )}
      </div>

      <SwitchCard label="Its own look" hint="Off: the coin follows the look under Settings, Auctions. On: the sliders change this coin only." checked={ownLook} onChange={setOwnLook} />
      {ownLook && <SpinLookControls value={settings} onChange={update} />}
    </div>
  )
}

function SwitchCard({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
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

const FOUND = {
  tilted: "Picked the band along the bottom of the coin. Fine-tune it with the sliders.",
  strip: "Picked the middle of the solid area. Fine-tune it with the sliders.",
  random: "Picked a random part. Press again for another.",
}

/** Which part of the edge photo is wrapped around the rim */
function SideCrop({ side, value, settings, onChange }: { side: string; value: Own; settings: SpinSettings; onChange: (patch: Own) => void }) {
  const [photo, setPhoto] = useState<Source | null>(null)
  const [message, setMessage] = useState("")
  useEffect(() => {
    let cancelled = false
    loadPhoto(side, 1400)
      .then((loaded) => !cancelled && setPhoto(loaded))
      .catch(() => !cancelled && setMessage("The edge photo couldn't be read."))
    return () => {
      cancelled = true
    }
  }, [side])

  const crop = (value.crop as Crop | null | undefined) ?? DEFAULT_SIDE_CROP
  const setCrop = (patch: Partial<Crop>) => onChange({ crop: { ...crop, ...patch } })
  const find = (kind: keyof typeof FOUND) => {
    if (!photo) return
    onChange({ crop: autoSideCrop(photo, kind) })
    setMessage(FOUND[kind])
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">The strip below is wrapped around the coin. Keep it inside the solid edge, without any background.</p>
      {photo && <SideStrip photo={photo} settings={settings} crop={crop} />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!photo} onClick={() => find("tilted")}>
          <WandSparkles data-icon="inline-start" /> Find edge (tilted photo)
        </Button>
        <Button type="button" variant="outline" disabled={!photo} onClick={() => find("strip")}>
          <WandSparkles data-icon="inline-start" /> Find edge (edge only)
        </Button>
        <Button type="button" variant="outline" disabled={!photo} onClick={() => find("random")}>
          <Shuffle data-icon="inline-start" /> Random part
        </Button>
      </div>
      <p aria-live="polite" className="text-xs text-muted-foreground empty:hidden">
        {message}
      </p>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <SpinSlider label="Left" min={0} max={0.9} step={0.01} format={percent} value={crop.left} onChange={(left) => setCrop({ left: Math.max(0, Math.min(left, crop.right - 0.05)) })} />
        <SpinSlider label="Right" min={0.1} max={1} step={0.01} format={percent} value={crop.right} onChange={(right) => setCrop({ right: Math.min(1, Math.max(right, crop.left + 0.05)) })} />
        <SpinSlider label="Top" min={0} max={0.9} step={0.01} format={percent} value={crop.top} onChange={(top) => setCrop({ top: Math.max(0, Math.min(top, crop.bottom - 0.02)) })} />
        <SpinSlider label="Bottom" min={0.1} max={1} step={0.01} format={percent} value={crop.bottom} onChange={(bottom) => setCrop({ bottom: Math.min(1, Math.max(bottom, crop.top + 0.02)) })} />
        <SpinChoice
          label="Edge photo"
          value={Number(value.side_rotate) || 0}
          options={[
            { value: 0, label: "As it is" },
            { value: 90, label: "Turn 90°" },
          ]}
          onChange={(side_rotate) => onChange({ side_rotate })}
        />
      </div>
      <details className="rounded-xl border bg-card px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">How to take a good edge photo</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Stand the coin on its edge, or lean it against something, so the edge faces the camera.</li>
          <li>Hold the camera level with the edge and fill the picture with it.</li>
          <li>Use soft light from a window, no flash, and tap the edge to focus.</li>
          <li>Move closer instead of zooming in, and hold the phone steady.</li>
          <li>Use a plain background that doesn't shine, and avoid glare and shadows.</li>
          <li>If the coin stood upright and you photographed it head-on, choose Turn 90°.</li>
        </ol>
      </details>
    </div>
  )
}

function SideStrip({ photo, settings, crop }: { photo: Source; settings: SpinSettings; crop: Crop }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { left, right, top, bottom } = crop
  const rotate = settings.side_rotate
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const strip = cropSideStrip(photo, { ...settings, crop: { left, right, top, bottom }, side_rotate: rotate })
    canvas.width = 300
    canvas.height = Math.min(140, Math.max(16, Math.round((300 * strip.height) / strip.width)))
    canvas.getContext("2d")?.drawImage(strip, 0, 0, canvas.width, canvas.height)
  }, [photo, settings, left, right, top, bottom, rotate])
  return <canvas ref={ref} role="img" aria-label="The part of the edge photo that is used" className="h-auto max-h-24 w-full max-w-md rounded-lg border bg-ink" />
}
