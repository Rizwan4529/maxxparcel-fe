import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { useReducedMotion } from "framer-motion"
import { Loader2, Pause, Play } from "lucide-react"
import {
  drawSpinOriented,
  loadSpinPhotos,
  motionAxis,
  prepareSpin,
  quatFromAxisAngle,
  quatMultiply,
  quatSlerp,
  quatTwist,
  type Axis,
  type PreparedSpin,
  type Quat,
  type SpinPhotos,
  type SpinSettings,
  type SpinSources,
} from "@/lib/coin-spin"
import { spinPixelRatio, useInView, usePageVisible, useSquareSize } from "@/hooks/use-coin-spin"
import { cn } from "@/lib/utils"

const TAU = Math.PI * 2
/** Settings that change the prepared pictures (the rest are read while drawing) */
const PREPARE_KEYS = ["auto_fit", "edge", "brightness", "contrast", "saturation", "warmth", "sparkles", "sparkle_seed", "crop", "side_rotate"] as const
// After letting go: a flick keeps turning and slows down, then the spin starts again after a short pause
const FLICK_SLOWDOWN = 2.5
const FLICK_STOP_SPEED = 0.4
const RESUME_AFTER_MS = 1200
/** How quickly the coin straightens up again once it spins by itself */
const SETTLE_RATE = 2.5
const HOLD_EDGE_MS = 2500

const ARROW_TURNS: Record<string, [Axis, number]> = {
  ArrowLeft: [[0, 1, 0], -0.2],
  ArrowRight: [[0, 1, 0], 0.2],
  ArrowUp: [[1, 0, 0], 0.2],
  ArrowDown: [[1, 0, 0], -0.2],
}

/** Everything that changes many times a second, kept out of React */
type Motion = {
  prepared: PreparedSpin | null
  settings: SpinSettings
  /** Where the coin points, and how far the shine has moved */
  orientation: Quat
  phase: number
  dirty: boolean
  holdUntil: number
  drag: { x: number; y: number; time: number; vx: number; vy: number } | null
  flick: { x: number; y: number } | null
  lastTouch: number
}

function rotate(m: Motion, axis: Axis, angle: number) {
  m.orientation = quatMultiply(quatFromAxisAngle(...axis, angle), m.orientation)
  m.phase += angle
  m.dirty = true
}

/**
 * A coin drawn live from its photos (addresses or files picked on this device), for the product page's 360° view and the
 * admin previews. It spins by itself; press and drag it in any direction to turn it, a flick keeps it turning, and the
 * arrow keys turn it too. Left alone it straightens up and spins again. Stops drawing while off screen.
 * holdEdgeKey: changing it shows the coin's edge for a moment (while the side photo is adjusted).
 * No photos: the sample coin.
 */
export function SpinCanvas({
  photos,
  settings,
  title = "coin",
  autoPlay = true,
  holdEdgeKey = 0,
  fill = 0.82,
  className,
}: {
  photos: SpinSources
  settings: SpinSettings
  title?: string
  autoPlay?: boolean
  holdEdgeKey?: number
  fill?: number
  className?: string
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const motion = useRef<Motion>({
    prepared: null,
    settings,
    orientation: quatFromAxisAngle(0, 1, 0, 0.6),
    phase: 0.6,
    dirty: true,
    holdUntil: 0,
    drag: null,
    flick: null,
    lastTouch: 0,
  })
  const size = useSquareSize(boxRef)
  const inView = useInView(boxRef)
  const pageVisible = usePageVisible()
  const reduceMotion = useReducedMotion()
  /** What the person chose with the button; until then it follows autoPlay */
  const [chosen, setChosen] = useState<boolean | null>(null)
  const playing = chosen ?? (autoPlay && !reduceMotion)
  const [dragging, setDragging] = useState(false)
  const { front, back, side } = photos
  const [loaded, setLoaded] = useState<{ from: SpinSources; photos: SpinPhotos | null } | null>(null)
  const current = loaded && loaded.from.front === front && loaded.from.back === back && loaded.from.side === side ? loaded : null
  const status = !current ? "loading" : current.photos ? "ready" : "error"
  const pixels = Math.round(size * spinPixelRatio())

  useEffect(() => {
    let cancelled = false
    const from = { front, back, side }
    loadSpinPhotos(from)
      .catch(() => null)
      .then((result) => {
        if (!cancelled) setLoaded({ from, photos: result })
      })
    return () => {
      cancelled = true
    }
  }, [front, back, side])

  useEffect(() => {
    motion.current.settings = settings
    motion.current.dirty = true
  }, [settings])

  // Adjusted photos, rim and sparkles (made again shortly after a slider stops moving)
  const ready = current?.photos
  const prepareKey = useMemo(() => JSON.stringify(PREPARE_KEYS.map((key) => settings[key] ?? null)), [settings])
  useEffect(() => {
    if (!ready) return
    const m = motion.current
    const timer = setTimeout(
      () => {
        m.prepared = prepareSpin(ready, m.settings)
        m.dirty = true
      },
      m.prepared ? 60 : 0,
    )
    return () => clearTimeout(timer)
  }, [ready, prepareKey])

  // Show the edge while the side photo is being adjusted
  useEffect(() => {
    if (!holdEdgeKey) return
    Object.assign(motion.current, { holdUntil: performance.now() + HOLD_EDGE_MS, orientation: quatFromAxisAngle(0, 1, 0, 1.25), flick: null, dirty: true })
  }, [holdEdgeKey])

  // Drawing loop, only while visible
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || pixels < 20 || !inView || !pageVisible) return
    canvas.width = canvas.height = pixels
    const context = canvas.getContext("2d", { willReadFrequently: true })
    if (!context) return
    const m = motion.current
    m.dirty = true
    // Phones draw at most 30 times a second
    const minGap = window.matchMedia("(pointer: coarse)").matches ? 1000 / 30 : 0
    let last = performance.now()
    let lastDraw = 0
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (m.drag) {
        // Turned by the pointer moves
      } else if (m.flick) {
        const speed = Math.hypot(m.flick.x, m.flick.y)
        rotate(m, [m.flick.x / speed, m.flick.y / speed, 0], speed * dt)
        const slow = Math.exp(-dt * FLICK_SLOWDOWN)
        m.flick = speed * slow < FLICK_STOP_SPEED ? null : { x: m.flick.x * slow, y: m.flick.y * slow }
        m.lastTouch = now
      } else if (playing && now > m.holdUntil && now - m.lastTouch > RESUME_AFTER_MS) {
        const axis = motionAxis(m.settings.motion)
        const direction = Number(m.settings.direction) === -1 ? -1 : 1
        rotate(m, axis, dt * TAU * 0.25 * (Number(m.settings.speed) || 1.2) * direction)
        // Straighten up after being turned by hand, keeping how far it has spun
        m.orientation = quatSlerp(m.orientation, quatTwist(m.orientation, axis), Math.min(1, dt * SETTLE_RATE))
      }
      if (m.dirty && m.prepared && now - lastDraw >= minGap) {
        drawSpinOriented(context, pixels, m.orientation, m.prepared, m.settings, { fill, phase: m.phase })
        m.dirty = false
        lastDraw = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [pixels, inView, pageVisible, playing, fill])

  const startDrag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    motion.current.drag = { x: e.clientX, y: e.clientY, time: performance.now(), vx: 0, vy: 0 }
    motion.current.flick = null
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const moveDrag = (e: PointerEvent<HTMLCanvasElement>) => {
    const m = motion.current
    const drag = m.drag
    if (!drag) return
    const now = performance.now()
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    const distance = Math.hypot(dx, dy)
    if (distance) {
      // The spot under the finger follows it: a coin width is half a turn
      const angle = (distance / Math.max(size, 1)) * Math.PI
      rotate(m, [-dy / distance, dx / distance, 0], angle)
      // Turning speed (rad/s) around the axis of this move, smoothed for the flick
      const dt = Math.max(0.008, (now - drag.time) / 1000)
      drag.vx = drag.vx * 0.4 + ((-dy / distance) * angle * 0.6) / dt
      drag.vy = drag.vy * 0.4 + ((dx / distance) * angle * 0.6) / dt
    }
    drag.x = e.clientX
    drag.y = e.clientY
    drag.time = now
    m.lastTouch = now
  }
  const endDrag = () => {
    const m = motion.current
    if (!m.drag) return
    const { vx, vy, time } = m.drag
    const now = performance.now()
    // Let go while still moving: keep turning (a flick)
    m.flick = now - time < 80 && Math.hypot(vx, vy) > FLICK_STOP_SPEED * 2 ? { x: vx, y: vy } : null
    m.drag = null
    m.lastTouch = now
    setDragging(false)
  }

  return (
    <div ref={boxRef} className={cn("relative grid size-full place-items-center overflow-hidden select-none", className)}>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-roledescription="360° view"
        aria-label={`${title}, turning in 3D. Drag it in any direction, or use the arrow keys, to turn it.`}
        style={{ width: size, height: size }}
        className={cn(
          // touch-none: dragging on the coin turns it instead of scrolling the page
          "block touch-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
          dragging ? "cursor-grabbing" : "cursor-grab",
          status !== "ready" && "invisible",
        )}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(e) => {
          const turn = ARROW_TURNS[e.key]
          if (!turn) return
          e.preventDefault()
          motion.current.flick = null
          motion.current.lastTouch = performance.now()
          rotate(motion.current, turn[0], turn[1])
        }}
      />

      {status === "loading" && (
        <div className="absolute inset-0 grid place-items-center" role="status">
          <Loader2 className="size-7 animate-spin text-primary" aria-hidden />
          <span className="sr-only">Loading the 360° view</span>
        </div>
      )}
      {status === "error" && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">The 360° view couldn't load. The photos are still in the gallery.</p>
      )}
      {status === "ready" && (
        <button
          type="button"
          onClick={() => setChosen(!playing)}
          aria-label={playing ? "Pause spinning" : "Spin by itself"}
          className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition-colors hover:bg-white"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
      )}
    </div>
  )
}
