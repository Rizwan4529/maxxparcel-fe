/**
 * Spin viewer: draws a 3D coin (or any round item) on a canvas from its front, back and side photos.
 * Ported to TypeScript from Bidalot's coin spin engine (drawing only; the GIF export and the drag-in-any-direction
 * viewer are not needed here). Everything runs in the browser.
 *
 * Settings (one flat object, see resolveSpin):
 *  - look (site wide, or the product's own): brightness, contrast, saturation, warmth, shine, sparkles, sparkle_seed,
 *    speed, direction (1 counter-clockwise / -1 clockwise), motion (turn | flip | roll), thickness
 *  - photo fit (per product): auto_fit, rotate_front / rotate_back (0 | 180), side_rotate (0 | 90), zoom, crop of the
 *    side photo, edge (plain | reeded)
 *
 * Photos are read with CORS (the API sends Access-Control-Allow-Origin), which the rim needs: it reads canvas pixels.
 */

const TAU = Math.PI * 2

export type SpinMode = "auto" | "hover" | "off"
export type Motion = "turn" | "flip" | "roll"
type Crop = { left: number; right: number; top: number; bottom: number }

export type SpinSettings = {
  brightness: number
  contrast: number
  saturation: number
  warmth: number
  shine: number
  sparkles: number
  sparkle_seed: number
  speed: number
  direction: number
  motion: Motion
  thickness: number
  auto_fit: boolean
  rotate_front: number
  rotate_back: number
  side_rotate: number
  zoom: number
  crop: Crop | null
  edge: "plain" | "reeded"
}

const DEFAULT_LOOK = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  warmth: 0,
  shine: 1,
  sparkles: 0,
  sparkle_seed: 1,
  speed: 1.2,
  direction: 1,
  motion: "turn" as Motion,
  thickness: 0.16,
}
const LOOK_KEYS = Object.keys(DEFAULT_LOOK)
const DEFAULT_SIDE_CROP: Crop = { left: 0.2, right: 0.8, top: 0.62, bottom: 0.9 }
const DEFAULT_FIT = { auto_fit: true, rotate_front: 0, rotate_back: 0, side_rotate: 0, zoom: 1, crop: null as Crop | null, edge: "plain" as const }
const FIT_KEYS = Object.keys(DEFAULT_FIT)

type Loose = Record<string, unknown> | null | undefined

const pick = (source: Loose, keys: string[]) => Object.fromEntries(keys.filter((key) => source?.[key] != null).map((key) => [key, source![key]]))

/** What one product uses: its own mode (else the site's), its own look when `custom_look` is on (else the site's), and its photo fit. */
export function resolveSpin(siteMode: SpinMode | undefined, siteSettings: Loose, own: Loose): { mode: SpinMode; settings: SpinSettings } {
  const item = own && typeof own === "object" ? own : {}
  const mode = (item.mode as SpinMode | undefined) || siteMode || "auto"
  return {
    mode,
    settings: {
      ...DEFAULT_LOOK,
      ...pick(siteSettings, LOOK_KEYS),
      ...(item.custom_look ? pick(item, LOOK_KEYS) : {}),
      ...DEFAULT_FIT,
      ...pick(item, FIT_KEYS),
    } as SpinSettings,
  }
}

/** Time for one full turn, in seconds */
export const spinPeriod = (settings: SpinSettings) => 4 / (Number(settings.speed) || DEFAULT_LOOK.speed)

/* ---------------------------------------------------------------- photos */

type Source = HTMLCanvasElement
const canvasCache = new Map<string, Promise<Source>>()
const CANVAS_CACHE_LIMIT = 40

const withSpinParam = (src: string) => `${src}${src.includes("?") ? "&" : "?"}spin=1`

function readImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    const remote = /^https?:/i.test(src) && !src.startsWith(window.location.origin)
    // Read with CORS (its own cache entry, so a photo shown before without CORS doesn't block the canvas)
    if (remote) image.crossOrigin = "anonymous"
    image.decoding = "async"
    image.src = remote ? withSpinParam(src) : src
    image.decode().then(
      () => resolve(image),
      () => reject(new Error("The photo could not be loaded")),
    )
  })
}

function toCanvas(image: HTMLImageElement, max: number) {
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  const scale = Math.min(1, max / Math.max(width, height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(2, Math.round(width * scale))
  canvas.height = Math.max(2, Math.round(height * scale))
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** A photo URL as a canvas no larger than `max` px, cached. Rejects when it can't be read (missing, or blocked by CORS). */
export function loadPhoto(source: string, max = 900): Promise<Source> {
  const key = `${max}|${source}`
  let pending = canvasCache.get(key)
  if (!pending) {
    pending = readImage(source).then((image) => toCanvas(image, max))
    pending.catch(() => canvasCache.delete(key))
    canvasCache.set(key, pending)
    if (canvasCache.size > CANVAS_CACHE_LIMIT) canvasCache.delete(canvasCache.keys().next().value!)
  }
  return pending
}

export type SpinPhotos = { front: Source; back: Source; side: Source | null }

/** Front, back and side photos; a side photo that can't be read falls back to a drawn rim. */
export async function loadSpinPhotos({ front, back, side }: { front: string; back: string; side: string }, max = 900): Promise<SpinPhotos> {
  const [frontCanvas, backCanvas, sideCanvas] = await Promise.all([
    loadPhoto(front, max),
    loadPhoto(back, max),
    // The rim needs about twice the face's detail (it runs around the coin)
    loadPhoto(side, Math.min(1400, Math.max(600, max * 2))).catch(() => null),
  ])
  return { front: frontCanvas, back: backCanvas, side: sideCanvas }
}

/* ---------------------------------------------------------------- rim */

/** Average colour of the outer ring, so the drawn rim matches a silver, gold or copper face. */
function rimColour(face: Source): [number, number, number] | null {
  try {
    const size = 64
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const x = canvas.getContext("2d", { willReadFrequently: true })!
    const s = Math.min(face.width, face.height)
    x.drawImage(face, (face.width - s) / 2, (face.height - s) / 2, s, s, 0, 0, size, size)
    const data = x.getImageData(0, 0, size, size).data
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const d = Math.hypot(i + 0.5 - size / 2, j + 0.5 - size / 2) / (size / 2)
        if (d < 0.78 || d > 0.94) continue
        const p = (j * size + i) * 4
        r += data[p]
        g += data[p + 1]
        b += data[p + 2]
        n++
      }
    }
    return n ? [r / n, g / n, b / n] : null
  } catch {
    return null
  }
}

/** The rim drawn when there is no side photo: the face's colour with a metallic shine, reeded only when asked. */
function rimStrip(colour: [number, number, number] | null, reeded: boolean) {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 64
  const x = canvas.getContext("2d", { willReadFrequently: true })!
  const [r, g, b] = colour || [168, 140, 220]
  const shade = (k: number) => `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`
  const gradient = x.createLinearGradient(0, 0, 0, 64)
  gradient.addColorStop(0, shade(0.55))
  gradient.addColorStop(0.5, shade(1.2))
  gradient.addColorStop(1, shade(0.55))
  x.fillStyle = gradient
  x.fillRect(0, 0, 512, 64)
  if (reeded) {
    x.fillStyle = "rgba(0,0,0,.4)"
    for (let i = 0; i < 512; i += 5) x.fillRect(i, 0, 2, 64)
  }
  return x.getImageData(0, 0, 512, 64)
}

/* ---------------------------------------------------------------- preparing */

function adjust(source: Source, s: SpinSettings): Source {
  const bri = Number(s.brightness) || 0
  const con = s.contrast ?? 1
  const sat = s.saturation ?? 1
  const war = Number(s.warmth) || 0
  if (bri === 0 && con === 1 && sat === 1 && war === 0) return source
  const canvas = document.createElement("canvas")
  canvas.width = source.width
  canvas.height = source.height
  const x = canvas.getContext("2d", { willReadFrequently: true })!
  x.drawImage(source, 0, 0)
  const image = x.getImageData(0, 0, canvas.width, canvas.height)
  const d = image.data
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] + war
    let g = d[i + 1]
    let b = d[i + 2] - war
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    r = y + (r - y) * sat
    g = y + (g - y) * sat
    b = y + (b - y) * sat
    d[i] = (r - 128) * con + 128 + bri
    d[i + 1] = (g - 128) * con + 128 + bri
    d[i + 2] = (b - 128) * con + 128 + bri
  }
  x.putImageData(image, 0, 0)
  return canvas
}

/** The strip of the side photo wrapped around the rim (cropped, then turned when it was photographed upright). */
function cropSideStrip(side: Source, settings: SpinSettings) {
  const crop = settings.crop || DEFAULT_SIDE_CROP
  const w = side.width
  const h = side.height
  const sw = Math.max(2, Math.round((crop.right - crop.left) * w))
  const sh = Math.max(2, Math.round((crop.bottom - crop.top) * h))
  let canvas = document.createElement("canvas")
  canvas.width = sw
  canvas.height = sh
  canvas.getContext("2d")!.drawImage(side, crop.left * w, crop.top * h, sw, sh, 0, 0, sw, sh)
  if (Number(settings.side_rotate) === 90) {
    const turned = document.createElement("canvas")
    turned.width = sh
    turned.height = sw
    const y = turned.getContext("2d")!
    y.translate(sh, 0)
    y.rotate(Math.PI / 2)
    y.drawImage(canvas, 0, 0)
    canvas = turned
  }
  return canvas
}

// Small seeded random generator, so sparkles sit in the same spots for every visitor
function seeded(seed: number) {
  let a = (Number(seed) || 1) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Sparkle = { x: number; y: number; r: number; k: number; ph: number }

function makeSparkles(count: number, seed: number): Sparkle[] {
  const random = seeded(seed)
  return Array.from({ length: Math.max(0, Math.round(count) || 0) }, () => {
    const angle = random() * TAU
    const radius = Math.sqrt(random()) * 0.78
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, r: 0.07 + random() * 0.09, k: 1 + Math.floor(random() * 3), ph: random() * TAU }
  })
}

/** Where the round item is in a photo with a plain background, in photo pixels; null when it can't tell. */
function findCoinBox(source: Source) {
  const W0 = source.width
  const H0 = source.height
  const w = Math.min(200, W0)
  const h = Math.max(2, Math.round((w * H0) / W0))
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const x = canvas.getContext("2d", { willReadFrequently: true })!
  x.drawImage(source, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  const P = (i: number, j: number) => (j * w + i) * 4
  const corners = [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
  ].map(([i, j]) => [...d.slice(P(i, j), P(i, j) + 4)])
  const transparent = corners.every((c) => c[3] < 128)
  if (!transparent) {
    // The four corners must look alike, or the background isn't plain
    for (const a of corners) {
      for (const b of corners) {
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 90) return null
      }
    }
  }
  const bg = [0, 1, 2].map((k) => corners.reduce((sum, c) => sum + c[k], 0) / 4)
  const fg = (p: number) => {
    if (d[p + 3] < 128) return false
    if (transparent) return true
    return Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2]) > 48
  }
  const rows = new Array<number>(h).fill(0)
  const cols = new Array<number>(w).fill(0)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (fg(P(i, j))) {
        rows[j]++
        cols[i]++
      }
    }
  }
  // Ignore specks: a row or column counts once a few percent of it is the item
  const firstLast = (counts: number[], minimum: number) => {
    const first = counts.findIndex((n) => n >= minimum)
    let last = -1
    for (let k = counts.length - 1; k >= 0; k--) {
      if (counts[k] >= minimum) {
        last = k
        break
      }
    }
    return [first, last]
  }
  const [x0, x1] = firstLast(cols, Math.max(2, h * 0.03))
  const [y0, y1] = firstLast(rows, Math.max(2, w * 0.03))
  if (x0 < 0 || y0 < 0) return null
  const bw = (x1 - x0 + 1) / w
  const bh = (y1 - y0 + 1) / h
  if (bw < 0.25 || bh < 0.25 || (bw > 0.97 && bh > 0.97)) return null
  const scale = W0 / w
  return { cx: ((x0 + x1 + 1) / 2) * scale, cy: ((y0 + y1 + 1) / 2) * scale, side: Math.max(x1 - x0 + 1, y1 - y0 + 1) * scale }
}

/** The face photo cropped to the item (when found), so a photo with space around it still fills the face. */
function fitFace(source: Source, settings: SpinSettings) {
  if (settings.auto_fit === false) return source
  const box = findCoinBox(source)
  if (!box) return source
  const side = Math.round(box.side * 1.01)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = Math.max(2, side)
  canvas.getContext("2d")!.drawImage(source, box.cx - side / 2, box.cy - side / 2, side, side, 0, 0, side, side)
  return canvas
}

export type PreparedSpin = { front: Source; back: Source; strip: ImageData; sparkles: Sparkle[] }

/** Everything the drawing needs, made once per product and settings (photos adjusted, rim strip, sparkles). */
export function prepareSpin(photos: SpinPhotos, settings: SpinSettings): PreparedSpin {
  const front = fitFace(photos.front, settings)
  const back = fitFace(photos.back, settings)
  let strip: ImageData
  // A side photo gives the real edge; without one the rim is drawn, plain unless set to reeded
  if (photos.side) {
    const stripCanvas = cropSideStrip(adjust(photos.side, settings), settings)
    strip = stripCanvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, stripCanvas.width, stripCanvas.height)
  } else {
    strip = rimStrip(rimColour(adjust(front, settings)), settings.edge === "reeded")
  }
  return { front: adjust(front, settings), back: adjust(back, settings), strip, sparkles: makeSparkles(settings.sparkles, settings.sparkle_seed) }
}

/* ---------------------------------------------------------------- drawing */

type Ctx = CanvasRenderingContext2D

function drawFace(x: Ctx, image: Source, vx: number, cy: number, R: number, c: number, theta: number, rot: number, ia: number, settings: SpinSettings, sparkles: Sparkle[]) {
  const w = image.width
  const h = image.height
  const zoom = Math.max(1, Number(settings.zoom) || 1)
  const s = Math.min(w, h) / zoom
  const shine = settings.shine ?? 1
  x.save()
  x.translate(vx, cy)
  if (rot) x.rotate(rot)
  x.scale(c, 1)
  x.beginPath()
  x.arc(0, 0, R - 0.5, 0, TAU)
  x.clip()
  x.save()
  if (ia) x.rotate(ia)
  x.drawImage(image, (w - s) / 2, (h - s) / 2, s, s, -R, -R, 2 * R, 2 * R)
  x.restore()
  // Moving shine
  if (shine > 0) {
    const p = (((theta / Math.PI) % 1) + 1) % 1
    x.save()
    x.translate(-1.5 * R + 3 * R * p, 0)
    x.rotate(0.5)
    const g = x.createLinearGradient(-0.3 * R, 0, 0.3 * R, 0)
    g.addColorStop(0, "rgba(255,255,255,0)")
    g.addColorStop(0.5, `rgba(255,255,255,${0.38 * shine})`)
    g.addColorStop(1, "rgba(255,255,255,0)")
    x.globalCompositeOperation = "lighter"
    x.fillStyle = g
    x.fillRect(-0.3 * R, -2 * R, 0.6 * R, 4 * R)
    x.restore()
  }
  if (sparkles.length) {
    x.save()
    x.globalCompositeOperation = "lighter"
    for (const q of sparkles) {
      const v = Math.pow(Math.max(0, Math.sin(theta * q.k + q.ph)), 10)
      if (v < 0.04) continue
      const r = q.r * R * (0.55 + 0.45 * v)
      x.save()
      x.translate(q.x * R, q.y * R)
      x.globalAlpha = v
      const gg = x.createRadialGradient(0, 0, 0, 0, 0, r)
      gg.addColorStop(0, "rgba(255,255,235,1)")
      gg.addColorStop(0.35, "rgba(255,240,190,.45)")
      gg.addColorStop(1, "rgba(255,240,190,0)")
      x.fillStyle = gg
      x.fillRect(-r, -r, 2 * r, 2 * r)
      x.fillStyle = "rgba(255,255,245,.95)"
      x.fillRect(-r * 1.7, -r * 0.05, r * 3.4, r * 0.1)
      x.fillRect(-r * 0.05, -r * 1.7, r * 0.1, r * 3.4)
      x.restore()
    }
    x.restore()
  }
  // Darker as the face turns away
  x.fillStyle = `rgba(0,0,0,${0.45 * (1 - c)})`
  x.fillRect(-R, -R, 2 * R, 2 * R)
  x.restore()
}

function drawEdge(x: Ctx, size: number, R: number, H: number, c: number, s: number, theta: number, strip: ImageData) {
  const cx = size / 2
  const cy = size / 2
  const x0 = Math.max(0, Math.floor(cx - R * c - H - 1))
  const x1 = Math.min(size, Math.ceil(cx + R * c + H + 1))
  if (x1 <= x0) return
  const W = x1 - x0
  const image = x.getImageData(x0, 0, W, size)
  const d = image.data
  const sd = strip.data
  const sw = strip.width
  const sh = strip.height
  const sg = Math.sign(s)
  for (let py = 0; py < size; py++) {
    const sa = (py + 0.5 - cy) / R
    if (sa < -1 || sa > 1) continue
    const ca = -sg * Math.sqrt(1 - sa * sa)
    const nz = -ca * s
    if (nz <= 0) continue
    const ang = Math.atan2(sa, ca)
    const u = Math.abs(((((ang / TAU) % 1) + 1) % 1) * 2 - 1)
    const sx = (u * (sw - 1)) | 0
    const rimx = cx + R * ca * c
    const lit = (0.5 + 0.65 * nz) * (1 + 0.3 * Math.sin(theta * 2 + ang * 2))
    for (let px = x0; px < x1; px++) {
      const z = (px + 0.5 - rimx) / s
      if (z < -H || z > H) continue
      const sy = (((z / H + 1) / 2) * (sh - 1)) | 0
      const si = (sy * sw + sx) * 4
      const di = (py * W + (px - x0)) * 4
      d[di] = Math.min(255, sd[si] * lit)
      d[di + 1] = Math.min(255, sd[si + 1] * lit)
      d[di + 2] = Math.min(255, sd[si + 2] * lit)
      d[di + 3] = 255
    }
  }
  x.putImageData(image, x0, 0)
}

const flipCanvases = new Map<number, HTMLCanvasElement>()
function flipCanvas(size: number) {
  let canvas = flipCanvases.get(size)
  if (!canvas) {
    canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    flipCanvases.set(size, canvas)
  }
  return canvas
}

/**
 * One frame at angle `t` (radians, a full turn is 2π) on a square canvas of `size` px.
 * fill: share of the canvas the item's width takes. background: a colour, or transparent when left out.
 */
export function drawSpin(x: Ctx, size: number, t: number, prepared: PreparedSpin, settings: SpinSettings, { fill = 0.8, background }: { fill?: number; background?: string } = {}) {
  const R = size * 0.5 * fill
  const H = ((Number(settings.thickness) || DEFAULT_LOOK.thickness) * R) / 2
  const cx = size / 2
  const cy = size / 2
  const A = Math.PI / 2
  const direction = Number(settings.direction) === -1 ? -1 : 1
  const motion = settings.motion || "turn"
  const fa = Number(settings.rotate_front) === 180 ? Math.PI : 0
  const ba = Number(settings.rotate_back) === 180 ? Math.PI : 0
  const paint = (g: Ctx) => {
    g.clearRect(0, 0, size, size)
    if (background) {
      g.fillStyle = background
      g.fillRect(0, 0, size, size)
    }
  }
  paint(x)
  if (motion === "roll") {
    drawFace(x, prepared.front, cx, cy, R, 1, t, -direction * t, fa, settings, prepared.sparkles)
    return
  }
  let g = x
  let off = 0
  if (motion === "flip") {
    g = flipCanvas(size).getContext("2d", { willReadFrequently: true })!
    paint(g)
    off = -A
  }
  const theta = direction * t
  let c = Math.cos(theta)
  let s = Math.sin(theta)
  let face = prepared.front
  let ia = fa
  if (c < 0) {
    c = -c
    s = -s
    face = prepared.back
    ia = ba
  }
  if (Math.abs(s) > 1e-3) drawEdge(g, size, R, H, c, s, theta, prepared.strip)
  if (c > 1e-3) drawFace(g, face, cx + H * s, cy, R, c, theta, 0, ia + off, settings, prepared.sparkles)
  if (motion === "flip") {
    x.save()
    x.translate(cx, cy)
    x.rotate(A)
    x.drawImage(flipCanvas(size), -cx, -cy)
    x.restore()
  }
}
