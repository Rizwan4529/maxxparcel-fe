import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type PointerEvent } from "react"

/** Long enough not to fire on a slow tap, and just before Android opens its own long-press menu (500 ms) */
const HOLD_MS = 450
/** A finger that moves this far (px) is scrolling */
const HOLD_SLOP = 10
/** A long press here already means something else: select text, open a menu, drag */
const NOT_HERE = "input, textarea, select, [contenteditable='true'], [aria-haspopup], [data-no-hold]"

type Options = {
  /** Ticking has started: a tap anywhere on an item ticks it instead of opening it */
  picking: boolean
  onHold: (id: string) => void
  onToggle: (id: string) => void
}

/**
 * Press and hold an item to start ticking several, as phones do. Spread the result on the list and give each item
 * `data-pick={id}`. Only touch and pen: a mouse keeps its tick boxes. Taps, links and scrolling work as before.
 */
export function useHoldToSelect({ picking, onHold, onToggle }: Options) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef({ x: 0, y: 0 })
  const touch = useRef(false)
  // The finger that just held an item lets go: that click must open or untick nothing
  const held = useRef(false)

  const stop = () => window.clearTimeout(timer.current)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Menus and dialogs opened from an item are drawn elsewhere, but React still sends their events here
  const itemAt = (e: { target: EventTarget; currentTarget: HTMLElement }) => {
    const item = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-pick]") : null
    return item && e.currentTarget.contains(item) ? item : null
  }

  return {
    "data-hold-list": "",
    onPointerDownCapture: (e: PointerEvent<HTMLElement>) => {
      stop()
      held.current = false
      touch.current = e.pointerType !== "mouse"
      const item = itemAt(e)
      if (!touch.current || !e.isPrimary || picking || !item || (e.target as Element).closest(NOT_HERE)) return
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        held.current = true
        // A tick you can feel (Android; iPhones don't offer it to websites)
        navigator.vibrate?.(15)
        onHold(item.dataset.pick!)
      }, HOLD_MS)
    },
    onPointerMoveCapture: (e: PointerEvent<HTMLElement>) => {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > HOLD_SLOP) stop()
    },
    onPointerUpCapture: stop,
    onPointerCancelCapture: stop,
    onContextMenuCapture: (e: MouseEvent<HTMLElement>) => {
      if (touch.current && itemAt(e) && !(e.target as Element).closest(NOT_HERE)) e.preventDefault()
    },
    // iPhones lift a held link or picture to drag it
    onDragStartCapture: (e: DragEvent<HTMLElement>) => {
      if (touch.current && itemAt(e)) e.preventDefault()
    },
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      const item = itemAt(e)
      if (!item || (!held.current && !picking)) return
      e.preventDefault()
      e.stopPropagation()
      if (held.current) held.current = false
      else onToggle(item.dataset.pick!)
    },
  }
}

/** Ticking for lists that aren't a DataTable. Items that go away (deleted, filtered out) are no longer ticked. */
export function usePicking(ids: string[]) {
  const [picked, setPicked] = useState<string[] | null>(null)
  const now = picked?.filter((id) => ids.includes(id)) ?? []
  // Everything ticked is gone: that job is done
  if (picked?.length && !now.length) setPicked(null)
  const picking = picked !== null

  const clear = () => setPicked(null)
  const toggle = (id: string) => {
    const next = now.includes(id) ? now.filter((i) => i !== id) : [...now, id]
    setPicked(next.length ? next : null)
  }
  const list = useHoldToSelect({ picking, onHold: (id) => setPicked([id]), onToggle: toggle })
  return {
    picking,
    count: now.length,
    has: (id: string) => now.includes(id),
    all: now.length === ids.length,
    pickAll: () => setPicked(now.length === ids.length ? [] : ids),
    /** Start with nothing ticked */
    begin: () => setPicked([]),
    clear,
    list,
  }
}
