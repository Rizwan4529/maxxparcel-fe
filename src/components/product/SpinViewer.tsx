import { useEffect, useMemo, useRef, useState } from "react"
import { Hand, Pause, Play } from "lucide-react"
import type { Product } from "@/data/types"
import { useRemote } from "@/hooks/use-remote"
import { useBusiness } from "@/lib/content"
import { drawSpin, loadSpinPhotos, prepareSpin, resolveSpin, spinPeriod } from "@/lib/coin-spin"
import { cn } from "@/lib/utils"

type Spin = NonNullable<Product["spin"]>

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * The product turning in 3D from its front, back and side photos (ported from Bidalot's coin spin).
 * Spins by itself while on screen (or on hover, per the site setting); drag to turn it by hand.
 */
export function SpinViewer({ spin, title, className }: { spin: Spin; title: string; className?: string }) {
  const business = useBusiness()
  const { mode, settings } = useMemo(
    () => resolveSpin(business?.coin_spin_mode, business?.coin_spin_settings, spin.settings),
    [business?.coin_spin_mode, business?.coin_spin_settings, spin.settings],
  )
  const photos = useRemote(`spin|${spin.front}|${spin.back}|${spin.side}`, () => loadSpinPhotos(spin, 900))
  const prepared = useMemo(() => (photos.data ? prepareSpin(photos.data, settings) : null), [photos.data, settings])

  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const angle = useRef(0)
  const drag = useRef<{ x: number; angle: number } | null>(null)
  const [playing, setPlaying] = useState(() => mode === "auto" && !reducedMotion())
  const [hovered, setHovered] = useState(false)
  const [dragging, setDragging] = useState(false)
  const animate = (playing || (mode === "hover" && hovered)) && !dragging

  // Draw: a square canvas sized to the box, redrawn every frame while it spins (only on screen, tab visible)
  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas || !prepared) return
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return
    const ratio = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1))
    let size = 0
    let frame = 0
    let last = 0
    let visible = true
    const period = spinPeriod(settings)

    const draw = () => drawSpin(ctx, size, angle.current, prepared, settings, { fill: 0.82 })
    const resize = () => {
      const rect = box.getBoundingClientRect()
      const css = Math.max(40, Math.floor(Math.min(rect.width, rect.height)))
      size = Math.round(css * ratio)
      canvas.width = canvas.height = size
      canvas.style.width = canvas.style.height = `${css}px`
      draw()
    }
    const tick = (now: number) => {
      if (last) angle.current += ((now - last) / 1000) * ((Math.PI * 2) / period)
      last = now
      draw()
      frame = requestAnimationFrame(tick)
    }
    const start = () => {
      if (frame || !animate || !visible || document.hidden) return
      last = 0
      frame = requestAnimationFrame(tick)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
    }
    const onVisibility = () => (document.hidden ? stop() : start())

    resize()
    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(box)
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
      else stop()
    })
    viewObserver.observe(box)
    document.addEventListener("visibilitychange", onVisibility)
    start()
    return () => {
      stop()
      sizeObserver.disconnect()
      viewObserver.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [prepared, settings, animate])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, angle: angle.current }
    setDragging(true)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !prepared || !canvasRef.current) return
    const width = boxRef.current?.getBoundingClientRect().width || 400
    angle.current = drag.current.angle + ((e.clientX - drag.current.x) / width) * Math.PI * 2
    const ctx = canvasRef.current.getContext("2d", { willReadFrequently: true })
    if (ctx) drawSpin(ctx, canvasRef.current.width, angle.current, prepared, settings, { fill: 0.82 })
  }
  const endDrag = () => {
    drag.current = null
    setDragging(false)
  }

  return (
    <div
      className={cn(
        "relative isolate size-full overflow-hidden bg-[radial-gradient(circle_at_50%_45%,var(--color-lavender),color-mix(in_oklab,var(--color-primary)_14%,var(--color-card))_75%)] dark:bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklab,var(--color-primary)_28%,var(--color-night)),var(--color-night)_75%)]",
        className,
      )}
    >
      <div
        ref={boxRef}
        role="img"
        aria-label={`${title}, turning view`}
        className={cn("absolute inset-0 grid touch-pan-y place-items-center select-none", dragging ? "cursor-grabbing" : "cursor-grab")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <canvas ref={canvasRef} className={cn("transition-opacity duration-500", prepared ? "opacity-100" : "opacity-0")} />
      </div>

      {!prepared && !photos.error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
          <span className="size-1/2 max-h-64 max-w-64 animate-pulse rounded-full bg-primary/15" />
        </div>
      )}
      {photos.error && (
        <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground">The turning view couldn't load. The photos are still in the gallery.</p>
      )}

      <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause turning" : "Turn automatically"}
          className="grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition-colors hover:bg-white"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-ink backdrop-blur">
          <Hand className="size-3.5" aria-hidden /> Drag to turn
        </span>
      </div>
    </div>
  )
}
