import { useEffect, useState } from "react"
import { Download, Film, Loader2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { SpinChoice } from "@/components/admin/spin/SpinControls"
import { loadSpinPhotos, makeSpinGif, prepareSpin, type SpinSettings, type SpinSources } from "@/lib/coin-spin"

const fileName = (title: string) =>
  `${
    title
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "coin"
  }-spin.gif`

/** Makes a looping GIF of the spinning coin on this device, ready to download (nothing is uploaded). */
export function SpinGifMaker({ photos, settings, title }: { photos: SpinSources; settings: SpinSettings; title: string }) {
  const [size, setSize] = useState(320)
  const [background, setBackground] = useState("#000000")
  const [progress, setProgress] = useState<string | null>(null)
  const [gif, setGif] = useState<{ url: string; bytes: number } | null>(null)

  // A new GIF replaces the old one, whose memory is freed
  useEffect(() => {
    if (!gif) return
    return () => URL.revokeObjectURL(gif.url)
  }, [gif])

  const make = async () => {
    setProgress("Reading the photos…")
    try {
      const prepared = prepareSpin(await loadSpinPhotos(photos), settings)
      const blob = await makeSpinGif(prepared, settings, {
        size,
        background,
        onProgress: (done, total, stage) => setProgress(stage === "encoding" ? "Building the GIF…" : `Drawing ${done} of ${total}`),
      })
      setGif({ url: URL.createObjectURL(blob), bytes: blob.size })
    } catch {
      toast.error("The GIF couldn't be made. Check that the coin's photos load, then try again.")
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-4">
      <p className="flex items-center gap-2 font-heading text-sm font-bold">
        <Film className="size-4 text-primary" aria-hidden /> Download as a GIF
      </p>
      <SpinChoice
        label="Size"
        value={size}
        options={[
          { value: 240, label: "240 px" },
          { value: 320, label: "320 px" },
          { value: 480, label: "480 px" },
        ]}
        onChange={setSize}
      />
      <SpinChoice
        label="Background"
        value={background}
        options={[
          { value: "#000000", label: "Black" },
          { value: "#ffffff", label: "White" },
        ]}
        onChange={setBackground}
      />
      <Button type="button" variant="outline" className="h-11 w-full" onClick={() => void make()} disabled={progress !== null}>
        {progress !== null && <Loader2 className="size-4 animate-spin" aria-hidden />}
        <span aria-live="polite">{progress ?? (gif ? "Make it again" : "Make GIF")}</span>
      </Button>
      {gif ? (
        <div className="space-y-3">
          <img src={gif.url} alt={`${title || "Coin"} spinning`} className="mx-auto w-full max-w-60 rounded-xl border" />
          <Button asChild className="h-11 w-full">
            <a href={gif.url} download={fileName(title)}>
              <Download data-icon="inline-start" /> Download ({(gif.bytes / 1048576).toFixed(1)} MB)
            </a>
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">One full turn that repeats, for a listing, an email or social media. Bigger ones take longer.</p>
      )}
    </div>
  )
}
