/**
 * Pre-drawn spin frames for the cards, shared by every card showing the same coin (ported from Bidalot).
 * - Only one coin is drawn at a time, so a page full of cards appearing at once stays smooth.
 * - Frames in use are kept; a few unused ones stay for scrolling back, older ones are freed.
 * - A coin that leaves the screen before its frames were drawn is dropped from the queue.
 */
import { closeFrames, loadSpinPhotos, prepareSpin, renderFrames, type SpinFrame, type SpinSettings, type SpinSources } from "@/lib/coin-spin"

const KEEP_IDLE = 6

type Entry = { users: number; lastUsed: number; frames: SpinFrame[] | null; controller: AbortController; promise: Promise<SpinFrame[]> }

const entries = new Map<string, Entry>()
let drawing: Promise<unknown> = Promise.resolve()

/** Runs the drawing parts one after another (photo downloads still happen in parallel) */
function exclusive<T>(task: () => Promise<T>) {
  const run = drawing.then(task)
  drawing = run.catch(() => undefined)
  return run
}

function freeEntry(key: string, entry: Entry) {
  entries.delete(key)
  entry.controller.abort()
  if (entry.frames) closeFrames(entry.frames)
}

function prune() {
  const idle = [...entries].filter(([, entry]) => entry.users === 0).sort((a, b) => a[1].lastUsed - b[1].lastUsed)
  idle.slice(0, Math.max(0, idle.length - KEEP_IDLE)).forEach(([key, entry]) => freeEntry(key, entry))
}

function startEntry(key: string, { photos, settings, size, fill }: { photos: SpinSources; settings: SpinSettings; size: number; fill: number }) {
  const controller = new AbortController()
  const { signal } = controller
  const promise = loadSpinPhotos(photos, Math.max(160, Math.round(size / fill))).then((loaded) =>
    exclusive(async () => {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError")
      return renderFrames(prepareSpin(loaded, settings), settings, size, { fill, signal })
    }),
  )
  const entry: Entry = { users: 0, lastUsed: Date.now(), frames: null, controller, promise }
  promise.then(
    (frames) => {
      entry.frames = frames
      // Dropped while the last frame was being drawn: nobody will free these later
      if (entries.get(key) !== entry) closeFrames(frames)
    },
    () => {
      if (entries.get(key) === entry) entries.delete(key)
    },
  )
  entries.set(key, entry)
  return entry
}

/** Frames of one turn for a coin (photos + settings) at `size` px. Call the returned release when the card stops showing them. */
export function acquireFrames(key: string, options: { photos: SpinSources; settings: SpinSettings; size: number; fill: number }) {
  const entry = entries.get(key) ?? startEntry(key, options)
  entry.users += 1
  entry.lastUsed = Date.now()
  const release = () => {
    if (entries.get(key) !== entry) return
    entry.users = Math.max(0, entry.users - 1)
    entry.lastUsed = Date.now()
    // Not drawn yet and nobody waiting: drop it instead of drawing a coin that is no longer on screen
    if (entry.users === 0 && !entry.frames) freeEntry(key, entry)
    else prune()
  }
  return { frames: entry.promise, release }
}
