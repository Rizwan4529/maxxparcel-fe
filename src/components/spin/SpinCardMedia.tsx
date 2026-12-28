import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "framer-motion"
import { Rotate3d } from "lucide-react"
import type { ProductSpin } from "@/data/types"
import { spinPeriod, type SpinFrame } from "@/lib/coin-spin"
import { acquireFrames } from "@/lib/coin-spin-frames"
import { spinPixelRatio, useCoinSpin, useInView, usePageVisible, useSquareSize } from "@/hooks/use-coin-spin"
import { cn } from "@/lib/utils"

/** Share of the picture's height the coin takes */
const CARD_FILL = 0.92

/** The backdrop behind a turning coin (cards and the product page) */
export const SPIN_BACKDROP =
  "bg-[radial-gradient(circle_at_50%_45%,var(--color-lavender),color-mix(in_oklab,var(--color-primary)_14%,var(--color-card))_75%)] dark:bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklab,var(--color-primary)_28%,var(--color-night)),var(--color-night)_75%)]"

/**
 * Laid over a card's photo: turns it into the spinning coin, depending on the spin mode (the store's, or the coin's own):
 * - auto: spins while the card is on screen (not for visitors who ask for reduced motion)
 * - hover: spins while the mouse is over the card, or after tapping the 360° button (phones)
 * - off: the photo only
 * The spin is drawn once into frames and then only played back, so many cards cost little.
 */
export function SpinCardMedia({ spin, title, buttonClassName }: { spin: ProductSpin; title: string; buttonClassName?: string }) {
  const { mode, settings, loaded } = useCoinSpin(spin.settings)
  const reduceMotion = useReducedMotion()
  const pageVisible = usePageVisible()
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const inView = useInView(boxRef, "120px 0px")
  const size = useSquareSize(boxRef)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [frames, setFrames] = useState<SpinFrame[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [showing, setShowing] = useState(false)

  const canSpin = loaded && mode !== "off" && !failed
  const hoverMode = canSpin && mode === "hover"
  const active = canSpin && inView && pageVisible && (hoverMode ? hovered || pinned : !reduceMotion)
  const pixels = Math.round(size * spinPixelRatio())
  const { front, back, side } = spin

  // The whole card counts as hovering the coin
  useEffect(() => {
    const card = boxRef.current?.closest("article")
    if (!hoverMode || !card) return
    const hover = (on: boolean) => (e: PointerEvent) => {
      if (e.pointerType === "mouse") setHovered(on)
    }
    const enter = hover(true)
    const leave = hover(false)
    card.addEventListener("pointerenter", enter)
    card.addEventListener("pointerleave", leave)
    return () => {
      card.removeEventListener("pointerenter", enter)
      card.removeEventListener("pointerleave", leave)
    }
  }, [hoverMode])

  // Draw (or reuse) the frames while the spin is wanted
  useEffect(() => {
    if (!active || pixels < 40) return
    let cancelled = false
    const key = [front, back, side, JSON.stringify(settings), pixels].join("|")
    const { frames: drawn, release } = acquireFrames(key, { photos: { front, back, side }, settings, size: pixels, fill: CARD_FILL })
    drawn.then(
      (result) => {
        if (!cancelled) setFrames(result)
      },
      (error) => {
        // A photo that can't be read keeps the card on its photo
        if (!cancelled && error?.name !== "AbortError") setFailed(true)
      },
    )
    return () => {
      cancelled = true
      setFrames(null)
      setShowing(false)
      release()
    }
  }, [active, front, back, side, settings, pixels])

  // Play the frames
  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!active || !frames?.length || !canvas || !context) return
    canvas.width = canvas.height = pixels
    const period = spinPeriod(settings) * 1000
    const start = performance.now()
    let last = -1
    let raf = 0
    const tick = (now: number) => {
      const index = Math.floor(((Math.max(0, now - start) % period) / period) * frames.length) % frames.length
      if (index !== last) {
        context.clearRect(0, 0, pixels, pixels)
        context.drawImage(frames[index], 0, 0)
        if (last === -1) setShowing(true)
        last = index
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, frames, pixels, settings])

  return (
    <>
      <div
        ref={boxRef}
        aria-hidden
        data-spinning={showing || undefined}
        className={cn("pointer-events-none absolute inset-0 grid place-items-center overflow-hidden transition-opacity duration-300", SPIN_BACKDROP, showing ? "opacity-100" : "opacity-0")}
      >
        <canvas ref={canvasRef} style={{ width: size, height: size }} />
      </div>
      {/* Phones (and keyboards) start the spin with this button in hover mode */}
      {hoverMode && (
        <button
          type="button"
          onClick={() => setPinned((on) => !on)}
          aria-pressed={pinned}
          aria-label={pinned ? `Stop spinning ${title}` : `Spin ${title}`}
          className={cn(
            "absolute z-10 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold shadow-soft backdrop-blur transition-colors",
            pinned ? "bg-primary text-primary-foreground" : "bg-white/90 text-ink hover:text-primary",
            buttonClassName,
          )}
        >
          <Rotate3d className="size-4" aria-hidden />
          360°
        </button>
      )}
    </>
  )
}
