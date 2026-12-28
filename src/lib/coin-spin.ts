/**
 * Spin viewer: draws a 3D coin (or any round item) on a canvas from its front, back and side photos.
 * and turns the spin into a looping GIF. Ported to TypeScript from Bidalot's coin spin engine. Everything runs in the
 * browser.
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
export type Crop = { left: number; right: number; top: number; bottom: number }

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

export const DEFAULT_LOOK = {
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
export const LOOK_KEYS = Object.keys(DEFAULT_LOOK)
export const DEFAULT_SIDE_CROP: Crop = { left: 0.2, right: 0.8, top: 0.62, bottom: 0.9 }
export const DEFAULT_FIT = { auto_fit: true, rotate_front: 0, rotate_back: 0, side_rotate: 0, zoom: 1, crop: null as Crop | null, edge: "plain" as const }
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

/** A photo by its address, or a file just picked on this device */
export type PhotoSource = string | Blob
export type Source = HTMLCanvasElement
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

/** A photo (URL, File or Blob) as a canvas no larger than `max` px, cached by URL. Rejects when it can't be read (missing, or blocked by CORS). */
export async function loadPhoto(source: PhotoSource | null | undefined, max = 900): Promise<Source | null> {
  if (!source) return null
  if (source instanceof Blob) {
    const url = URL.createObjectURL(source)
    try {
      return toCanvas(await readImage(url), max)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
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

export type SpinSources = { front?: PhotoSource | null; back?: PhotoSource | null; side?: PhotoSource | null }
export type SpinPhotos = { front: Source | null; back: Source | null; side: Source | null }

/** Front, back and side photos; a missing back uses the front, a missing (or unreadable) side uses a drawn rim. */
export async function loadSpinPhotos({ front, back, side }: SpinSources, max = 900): Promise<SpinPhotos> {
  const [frontCanvas, backCanvas, sideCanvas] = await Promise.all([
    loadPhoto(front, max),
    loadPhoto(back, max),
    // The rim needs about twice the face's detail (it runs around the coin)
    loadPhoto(side, Math.min(1400, Math.max(600, max * 2))).catch(() => null),
  ])
  return { front: frontCanvas, back: backCanvas, side: sideCanvas }
}

/** The sample coin, for trying the settings without a photo (brand purple). */
let sampleFace: Source | null = null
function getSampleFace() {
  if (sampleFace) return sampleFace
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  const x = canvas.getContext("2d")!
  const g = x.createRadialGradient(200, 190, 20, 256, 256, 290)
  g.addColorStop(0, "#ede9fe")
  g.addColorStop(0.5, "#a78bfa")
  g.addColorStop(1, "#5b21b6")
  x.fillStyle = g
  x.fillRect(0, 0, 512, 512)
  x.strokeStyle = "#4c1d95"
  x.lineWidth = 14
  x.beginPath()
  x.arc(256, 256, 236, 0, TAU)
  x.stroke()
  x.strokeStyle = "#ede9fe"
  x.lineWidth = 4
  x.beginPath()
  x.arc(256, 256, 212, 0, TAU)
  x.stroke()
  x.fillStyle = "#4c1d95"
  x.font = "bold 260px sans-serif"
  x.textAlign = "center"
  x.textBaseline = "middle"
  x.fillText("M", 256, 270)
  sampleFace = canvas
  return canvas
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
export function cropSideStrip(side: Source, settings: SpinSettings) {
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
function fitFace(source: Source | null | undefined, settings: SpinSettings) {
  if (!source || settings.auto_fit === false) return source ?? null
  const box = findCoinBox(source)
  if (!box) return source
  const side = Math.round(box.side * 1.01)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = Math.max(2, side)
  canvas.getContext("2d")!.drawImage(source, box.cx - side / 2, box.cy - side / 2, side, side, 0, 0, side, side)
  return canvas
}

export type PreparedSpin = { front: Source; back: Source; strip: ImageData; stripCanvas: Source | null; sparkles: Sparkle[] }

/** Everything the drawing needs, made once per product and settings (photos adjusted, rim strip, sparkles). No photos: the sample coin. */
export function prepareSpin(photos: SpinPhotos | null, settings: SpinSettings): PreparedSpin {
  const fittedFront = fitFace(photos?.front, settings)
  const fittedBack = fitFace(photos?.back, settings)
  const front = fittedFront ?? getSampleFace()
  const back = fittedBack ?? fittedFront ?? getSampleFace()
  let strip: ImageData
  let stripCanvas: Source | null = null
  // A side photo gives the real edge; without one the rim is drawn, plain unless set to reeded
  if (photos?.side) {
    stripCanvas = cropSideStrip(adjust(photos.side, settings), settings)
    strip = stripCanvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, stripCanvas.width, stripCanvas.height)
  } else {
    strip = rimStrip(photos?.front ? rimColour(adjust(front, settings)) : null, settings.edge === "reeded")
  }
  return { front: adjust(front, settings), back: adjust(back, settings), strip, stripCanvas, sparkles: makeSparkles(settings.sparkles, settings.sparkle_seed) }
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

/* ---------------------------------------------------------------- any direction (drag to turn) */

export type Axis = [number, number, number]
export type Quat = [number, number, number, number]

/*
 * The coin page's viewer lets visitors turn the coin any way they like, so it draws the coin in any orientation:
 * a rotation (quaternion [w, x, y, z]) from the coin's own axes (face in x / y, front face toward +z) to the screen
 * (x right, y down, z toward the viewer). The faces are photos mapped onto the tilted circle, the rim is traced
 * pixel by pixel (where each pixel's line of sight meets the coin's edge).
 */

export const quatFromAxisAngle = (ax: number, ay: number, az: number, angle: number): Quat => {
  const length = Math.hypot(ax, ay, az) || 1
  const s = Math.sin(angle / 2) / length
  return [Math.cos(angle / 2), ax * s, ay * s, az * s]
}

export const quatMultiply = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
]

const quatNormalize = (q: Quat): Quat => {
  const length = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  return q.map((v) => v / length) as Quat
}

/** Part of the way from a to b (shortest way round). */
export const quatSlerp = (a: Quat, b: Quat, t: number): Quat => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  let target = b
  if (d < 0) {
    d = -d
    target = b.map((v) => -v) as Quat
  }
  if (d > 0.9995) return quatNormalize(a.map((v, i) => v + (target[i] - v) * t) as Quat)
  const angle = Math.acos(Math.min(1, d))
  const sin = Math.sin(angle)
  const wa = Math.sin((1 - t) * angle) / sin
  const wb = Math.sin(t * angle) / sin
  return a.map((v, i) => v * wa + target[i] * wb) as Quat
}

/** Only the part of the rotation around `axis` (the coin upright again, keeping how far it has spun). */
export const quatTwist = (q: Quat, axis: Axis): Quat => {
  const p = q[1] * axis[0] + q[2] * axis[1] + q[3] * axis[2]
  const twist: Quat = [q[0], axis[0] * p, axis[1] * p, axis[2] * p]
  return Math.hypot(...twist) < 1e-6 ? [1, 0, 0, 0] : quatNormalize(twist)
}

/** Screen axis the coin spins around for each motion (matching the cards and GIF) */
export const motionAxis = (motion: Motion): Axis =>
  motion === "flip" ? [-1, 0, 0] : motion === "roll" ? [0, 0, -1] : [0, 1, 0]

// Rotation matrix, row by row
const quatToMatrix = ([w, x, y, z]: Quat) => [
  1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
  2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
  2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
]

// A face photo on the tilted coin: (a, b, c, d, e, f) maps the face's own x / y (−R..R) to the screen
type Transform = [number, number, number, number, number, number]
function drawFaceMapped(x: Ctx, image: Source, transform: Transform, R: number, facing: number, phase: number, ia: number, settings: SpinSettings, sparkles: Sparkle[]) {
  const w = image.width
  const h = image.height
  const zoom = Math.max(1, Number(settings.zoom) || 1)
  const s = Math.min(w, h) / zoom
  const shine = settings.shine ?? 1
  x.save()
  x.setTransform(...transform)
  x.beginPath()
  x.arc(0, 0, R - 0.5, 0, TAU)
  x.clip()
  x.save()
  if (ia) x.rotate(ia)
  x.drawImage(image, (w - s) / 2, (h - s) / 2, s, s, -R, -R, 2 * R, 2 * R)
  x.restore()
  if (shine > 0) {
    const p = (((phase / Math.PI) % 1) + 1) % 1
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
      const v = Math.pow(Math.max(0, Math.sin(phase * q.k + q.ph)), 10)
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
  x.fillStyle = `rgba(0,0,0,${0.45 * (1 - facing)})`
  x.fillRect(-R, -R, 2 * R, 2 * R)
  x.restore()
}

// The rim: for each pixel, where its line of sight first meets the coin's edge (a short cylinder)
function drawRimMapped(x: Ctx, size: number, R: number, H: number, M: number[], phase: number, strip: ImageData) {
  const dx = M[6]
  const dy = M[7]
  const dz = M[8]
  const A = dx * dx + dy * dy
  if (A < 1e-6) return // looking straight at a face: no rim to see
  const cx = size / 2
  const cy = size / 2
  const halfX = R * Math.sqrt(Math.max(0, 1 - M[2] * M[2])) + H * Math.abs(M[2]) + 2
  const halfY = R * Math.sqrt(Math.max(0, 1 - M[5] * M[5])) + H * Math.abs(M[5]) + 2
  const x0 = Math.max(0, Math.floor(cx - halfX))
  const x1 = Math.min(size, Math.ceil(cx + halfX))
  const y0 = Math.max(0, Math.floor(cy - halfY))
  const y1 = Math.min(size, Math.ceil(cy + halfY))
  if (x1 <= x0 || y1 <= y0) return
  const W = x1 - x0
  const image = x.getImageData(x0, y0, W, y1 - y0)
  const d = image.data
  const sd = strip.data
  const sw = strip.width
  const sh = strip.height
  const RR = R * R
  for (let py = y0; py < y1; py++) {
    const qy = py + 0.5 - cy
    for (let px = x0; px < x1; px++) {
      const qx = px + 0.5 - cx
      const ox = M[0] * qx + M[3] * qy
      const oy = M[1] * qx + M[4] * qy
      const B = 2 * (ox * dx + oy * dy)
      const disc = B * B - 4 * A * (ox * ox + oy * oy - RR)
      if (disc < 0) continue
      const t = (-B + Math.sqrt(disc)) / (2 * A)
      const z = M[2] * qx + M[5] * qy + t * dz
      if (z < -H || z > H) continue
      const hx = ox + t * dx
      const hy = oy + t * dy
      const facing = (dx * hx + dy * hy) / R
      if (facing <= 0) continue
      const ang = Math.atan2(hy, hx)
      const u = Math.abs(((((ang / TAU) % 1) + 1) % 1) * 2 - 1)
      const si = (((((z / H + 1) / 2) * (sh - 1)) | 0) * sw + ((u * (sw - 1)) | 0)) * 4
      const lit = (0.5 + 0.65 * facing) * (1 + 0.3 * Math.sin(phase * 2 + ang * 2))
      const di = ((py - y0) * W + (px - x0)) * 4
      d[di] = Math.min(255, sd[si] * lit)
      d[di + 1] = Math.min(255, sd[si + 1] * lit)
      d[di + 2] = Math.min(255, sd[si + 2] * lit)
      d[di + 3] = 255
    }
  }
  x.putImageData(image, x0, y0)
}

/**
 * The coin turned to `orientation` (quaternion). phase drives the moving shine and the sparkles. The back photo is
 * shown upright when the coin turns the way of its motion (side to side, or top over bottom for "flip").
 */
export function drawSpinOriented(
  x: Ctx,
  size: number,
  orientation: Quat,
  prepared: PreparedSpin,
  settings: SpinSettings,
  { fill = 0.8, phase = 0, background }: { fill?: number; phase?: number; background?: string } = {},
) {
  const R = size * 0.5 * fill
  const H = ((Number(settings.thickness) || DEFAULT_LOOK.thickness) * R) / 2
  const cx = size / 2
  const cy = size / 2
  const M = quatToMatrix(orientation)
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.clearRect(0, 0, size, size)
  if (background) {
    x.fillStyle = background
    x.fillRect(0, 0, size, size)
  }
  drawRimMapped(x, size, R, H, M, phase, prepared.strip)
  const facing = M[8]
  const fa = Number(settings.rotate_front) === 180 ? Math.PI : 0
  const ba = Number(settings.rotate_back) === 180 ? Math.PI : 0
  if (facing > 1e-3) {
    drawFaceMapped(x, prepared.front, [M[0], M[3], M[1], M[4], cx + M[2] * H, cy + M[5] * H], R, facing, phase, fa,
      settings, prepared.sparkles)
  } else if (facing < -1e-3) {
    const e = cx - M[2] * H
    const f = cy - M[5] * H
    const transform: Transform = settings.motion === "flip"
      ? [M[0], M[3], -M[1], -M[4], e, f]
      : [-M[0], -M[3], M[1], M[4], e, f]
    drawFaceMapped(x, prepared.back, transform, R, -facing, phase, ba, settings, prepared.sparkles)
  }
}

/* ---------------------------------------------------------------- side photo helpers */

/** Where the solid coin is in a side photo (ignores the plain background), as shares of the photo. */
function solidBox(source: Source) {
  const W0 = source.width
  const H0 = source.height
  const w = Math.min(400, W0)
  const h = Math.max(2, Math.round((w * H0) / W0))
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const x = canvas.getContext("2d", { willReadFrequently: true })!
  x.drawImage(source, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  const P = (i: number, j: number) => (j * w + i) * 4
  const bg = [0, 0, 0, 0]
  for (const [ci, cj] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) {
    const p = P(ci, cj)
    for (let k = 0; k < 4; k++) bg[k] += d[p + k] / 4
  }
  const fg = (i: number, j: number) => {
    const p = P(i, j)
    if (d[p + 3] < 128) return false
    if (bg[3] < 128) return true
    return Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2]) > 60
  }
  let x0 = w
  let x1 = 0
  let y0 = h
  let y1 = 0
  let count = 0
  for (let j = 0; j < h; j += 2) {
    for (let i = 0; i < w; i += 2) {
      if (fg(i, j)) {
        count++
        if (i < x0) x0 = i
        if (i > x1) x1 = i
        if (j < y0) y0 = j
        if (j > y1) y1 = j
      }
    }
  }
  if (count < ((w * h) / 4) * 0.05) {
    x0 = 0
    x1 = w - 1
    y0 = 0
    y1 = h - 1
  }
  const a = Math.round(x0 + 0.2 * (x1 - x0))
  const b = Math.round(x1 - 0.2 * (x1 - x0))
  let ra = -1
  let rb = -1
  let best = 0
  let start = -1
  for (let j = y0; j <= y1 + 1; j++) {
    let ok = j <= y1
    if (ok) {
      let k = 0
      let m = 0
      for (let i = a; i <= b; i++) {
        m++
        if (fg(i, j)) k++
      }
      ok = k / m > 0.97
    }
    if (ok && start < 0) start = j
    if (!ok && start >= 0) {
      if (j - start > best) {
        best = j - start
        ra = start
        rb = j - 1
      }
      start = -1
    }
  }
  if (ra < 0) {
    ra = y0
    rb = y1
  }
  return { x0: x0 / w, x1: (x1 + 1) / w, ya: ra / h, yb: (rb + 1) / h }
}

const clampCrop = ({ left, right, top, bottom }: Crop): Crop => {
  const c = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100
  return { left: c(left, 0, 0.9), right: c(right, 0.1, 1), top: c(top, 0, 0.9), bottom: c(bottom, 0.1, 1) }
}

/**
 * A crop for the side photo: "tilted" (the band along the bottom of a coin photographed from slightly above),
 * "strip" (the middle of an edge-only photo) or "random".
 */
export function autoSideCrop(side: Source, kind: "tilted" | "strip" | "random"): Crop {
  const s = solidBox(side)
  const H = s.yb - s.ya
  const W = s.x1 - s.x0
  if (kind === "tilted") {
    return clampCrop({ left: s.x0 + 0.2 * W, top: s.yb - 0.3 * H, right: s.x1 - 0.2 * W, bottom: s.yb - 0.05 * H })
  }
  if (kind === "strip") {
    return clampCrop({ left: s.x0 + 0.1 * W, top: s.ya + 0.06 * H, right: s.x1 - 0.1 * W, bottom: s.yb - 0.06 * H })
  }
  const w = (0.35 + Math.random() * 0.3) * W
  const h = (0.15 + Math.random() * 0.25) * H
  const left = s.x0 + Math.random() * (W - w)
  const top = s.ya + Math.random() * (H - h)
  return clampCrop({ left, top, right: left + w, bottom: top + h })
}

/* ---------------------------------------------------------------- frames and GIF */

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export type SpinFrame = ImageBitmap | HTMLCanvasElement

export const closeFrames = (frames: SpinFrame[]) =>
  frames.forEach((frame) => {
    if ("close" in frame) frame.close()
  })

/** Number of frames for one turn at `fps` frames a second */
export const frameCount = (settings: SpinSettings, fps: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(spinPeriod(settings) * fps)))

/**
 * Draws every frame of one turn ahead of time (the coin cards then only show pictures, which costs almost nothing),
 * a few at a time so the page stays smooth. Stops when `signal` is aborted.
 */
export async function renderFrames(
  prepared: PreparedSpin,
  settings: SpinSettings,
  size: number,
  { fill, count, signal }: { fill?: number; count?: number; signal?: AbortSignal } = {},
): Promise<SpinFrame[]> {
  const total = count || frameCount(settings, 20, 24, 60)
  const work = document.createElement("canvas")
  work.width = work.height = size
  const x = work.getContext("2d", { willReadFrequently: true })!
  const frames: SpinFrame[] = []
  let sliceStart = performance.now()
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) {
      closeFrames(frames)
      throw new DOMException("Aborted", "AbortError")
    }
    drawSpin(x, size, (TAU * i) / total + 0.001, prepared, settings, { fill })
    frames.push(
      typeof createImageBitmap === "function"
        ? await createImageBitmap(work)
        : (() => {
            const copy = document.createElement("canvas")
            copy.width = copy.height = size
            copy.getContext("2d")!.drawImage(work, 0, 0)
            return copy
          })(),
    )
    if (performance.now() - sliceStart > 8) {
      await nextTask()
      sliceStart = performance.now()
    }
  }
  return frames
}

type Rgb = number[]

function makePalette(samples: Rgb[]) {
  const boxes = [samples]
  while (boxes.length < 255) {
    let bi = -1
    let br = -1
    let ch = 0
    boxes.forEach((box, i) => {
      if (box.length < 2) return
      for (let k = 0; k < 3; k++) {
        let lo = 255
        let hi = 0
        box.forEach((p) => {
          lo = Math.min(lo, p[k])
          hi = Math.max(hi, p[k])
        })
        if (hi - lo > br) {
          br = hi - lo
          bi = i
          ch = k
        }
      }
    })
    if (bi < 0) break
    const box = boxes[bi].sort((a, c) => a[ch] - c[ch])
    const m = box.length >> 1
    boxes.splice(bi, 1, box.slice(0, m), box.slice(m))
  }
  const palette: Rgb[] = [[0, 0, 0]]
  boxes.forEach((box) => {
    if (!box.length) return
    const a = [0, 0, 0]
    box.forEach((p) => {
      a[0] += p[0]
      a[1] += p[1]
      a[2] += p[2]
    })
    palette.push(a.map((v) => Math.round(v / box.length)))
  })
  while (palette.length < 256) palette.push([0, 0, 0])
  return palette
}

function lzw(indexes: Uint8Array) {
  const out: number[] = []
  let bits = 0
  let nb = 0
  let cs = 9
  let next = 258
  const dict = new Map<number, number>()
  const put = (code: number) => {
    bits |= code << nb
    nb += cs
    while (nb >= 8) {
      out.push(bits & 255)
      bits >>>= 8
      nb -= 8
    }
  }
  put(256)
  let p = indexes[0]
  for (let i = 1; i < indexes.length; i++) {
    const k = indexes[i]
    const key = p * 256 + k
    const v = dict.get(key)
    if (v !== undefined) {
      p = v
      continue
    }
    put(p)
    if (next < 4096) {
      dict.set(key, next++)
      if (next > 1 << cs && cs < 12) cs++
    } else {
      put(256)
      dict.clear()
      next = 258
      cs = 9
    }
    p = k
  }
  put(p)
  put(257)
  if (nb) out.push(bits & 255)
  return out
}

async function encodeGif(frames: Uint8ClampedArray[], size: number, palette: Rgb[], delay: number) {
  const out: number[] = []
  const w2 = (n: number) => out.push(n & 255, (n >> 8) & 255)
  "GIF89a".split("").forEach((ch) => out.push(ch.charCodeAt(0)))
  w2(size)
  w2(size)
  out.push(0xf7, 0, 0)
  palette.forEach((p) => out.push(p[0], p[1], p[2]))
  out.push(0x21, 0xff, 11)
  "NETSCAPE2.0".split("").forEach((ch) => out.push(ch.charCodeAt(0)))
  out.push(3, 1, 0, 0, 0)
  const cache = new Int16Array(32768).fill(-1)
  const near = (r: number, g: number, b: number) => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    if (cache[key] >= 0) return cache[key]
    let bi = 0
    let bd = 1e9
    for (let i = 0; i < 256; i++) {
      const q = palette[i]
      const d = (q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2
      if (d < bd) {
        bd = d
        bi = i
      }
    }
    cache[key] = bi
    return bi
  }
  for (const frame of frames) {
    const indexes = new Uint8Array(size * size)
    for (let i = 0; i < indexes.length; i++) {
      const r = frame[i * 4]
      const g = frame[i * 4 + 1]
      const b = frame[i * 4 + 2]
      indexes[i] = r + g + b < 12 ? 0 : near(r, g, b)
    }
    out.push(0x21, 0xf9, 4, 0x04)
    w2(delay)
    out.push(0, 0)
    out.push(0x2c)
    w2(0)
    w2(0)
    w2(size)
    w2(size)
    out.push(0, 8)
    const data = lzw(indexes)
    for (let i = 0; i < data.length; i += 255) {
      const chunk = data.slice(i, i + 255)
      out.push(chunk.length)
      for (let j = 0; j < chunk.length; j++) out.push(chunk[j])
    }
    out.push(0)
    await nextTask()
  }
  out.push(0x3b)
  return new Uint8Array(out)
}

/**
 * A looping GIF of one turn. background: the GIF's background colour (GIFs have no soft transparency).
 * onProgress(done, total, stage) reports the drawing and encoding.
 */
export async function makeSpinGif(
  prepared: PreparedSpin,
  settings: SpinSettings,
  { size = 320, background = "#000000", onProgress }: { size?: number; background?: string; onProgress?: (done: number, total: number, stage: "drawing" | "encoding") => void } = {},
) {
  const period = spinPeriod(settings)
  const total = frameCount(settings, 20, 36, 90)
  const delay = Math.max(3, Math.round((period * 100) / total))
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const x = canvas.getContext("2d", { willReadFrequently: true })!
  const frames: Uint8ClampedArray[] = []
  const samples: Rgb[] = []
  for (let i = 0; i < total; i++) {
    drawSpin(x, size, (TAU * i) / total + 0.001, prepared, settings, { background })
    const data = x.getImageData(0, 0, size, size).data
    frames.push(data)
    if (i % 4 === 0) {
      for (let j = 0; j < data.length; j += 28) {
        if (data[j] + data[j + 1] + data[j + 2] >= 12) samples.push([data[j], data[j + 1], data[j + 2]])
      }
    }
    onProgress?.(i + 1, total, "drawing")
    await nextTask()
  }
  onProgress?.(total, total, "encoding")
  await nextTask()
  const bytes = await encodeGif(frames, size, makePalette(samples), delay)
  return new Blob([bytes], { type: "image/gif" })
}
