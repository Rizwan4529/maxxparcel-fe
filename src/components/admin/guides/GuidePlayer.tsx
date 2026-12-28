import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { createPortal } from "react-dom"
import { useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, CircleCheckBig, Volume2, VolumeX, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { GuideTarget } from "@/lib/admin/guide-targets"
import { guideById, nextStepIndex, type Guide, type GuideStep } from "@/lib/admin/guides"
import { useGuidePlayer } from "@/stores/guide-player"
import { canSpeak, useSpeech } from "@/stores/speech"
import { cn } from "@/lib/utils"

const GAP = 12
const RING = 6

/**
 * Plays a "Show me how" guide on the real screens: the step's button or field is lit up, a small card says what to do,
 * and pressing the lit-up button moves the guide on. Nothing is blocked, so the job really gets done along the way.
 */
export function GuidePlayer() {
  const guide = guideById(useGuidePlayer((s) => s.guideId))
  const run = useGuidePlayer((s) => s.run)
  return guide ? createPortal(<Player key={run} guide={guide} />, document.body) : null
}

function Player({ guide }: { guide: Guide }) {
  const navigate = useNavigate()
  const index = useGuidePlayer((s) => s.step)
  const goTo = useGuidePlayer((s) => s.goTo)
  const [seen, setSeen] = useState<ReadonlySet<GuideTarget>>(new Set())
  const step = guide.steps[index]

  // Every guide begins on Home
  useEffect(() => {
    navigate("/admin")
  }, [navigate])

  const advance = useCallback(
    (found: boolean) => {
      const now = found ? new Set([...seen, guide.steps[index].target]) : seen
      setSeen(now)
      goTo(nextStepIndex(guide, index, now))
    },
    [goTo, guide, index, seen],
  )

  if (!step) return <DoneCard guide={guide} />
  return <StepCard key={index} guide={guide} step={step} index={index} onAdvance={advance} onBack={index > 0 ? () => goTo(nextStepIndex(guide, index, seen, true)) : undefined} />
}

/** The first one that can be seen: some buttons exist twice, for phones and for computers */
function findTarget(name: GuideTarget) {
  return [...document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`)].find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"
  })
}

/** The window on top, if one is open */
function openDialog() {
  const all = document.querySelectorAll<HTMLElement>('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')
  return all.length ? all[all.length - 1] : null
}

type Box = { top: number; left: number; width: number; height: number }

/** Where the card goes: clear of the lit-up part, inside what the phone's keyboard leaves visible */
function placeCard(card: HTMLElement, avoid: Box | null) {
  const vv = window.visualViewport
  const view = { top: vv?.offsetTop ?? 0, left: vv?.offsetLeft ?? 0, width: vv?.width ?? window.innerWidth, height: vv?.height ?? window.innerHeight }
  const h = card.offsetHeight
  const w = card.offsetWidth
  const bar = document.querySelector<HTMLElement>("[data-admin-bar]")
  const barTop = !openDialog() && bar?.offsetHeight ? bar.getBoundingClientRect().top : Infinity
  const top = view.top + GAP
  const bottom = Math.min(view.top + view.height, barTop) - h - GAP
  const center = view.left + (view.width - w) / 2
  if (!avoid) return view.width < 640 ? { top: bottom, left: center } : { top: bottom, left: view.left + view.width - w - GAP * 2 }

  const overlap = (p: { top: number; left: number }) =>
    Math.max(0, Math.min(p.top + h, avoid.top + avoid.height) - Math.max(p.top, avoid.top)) * Math.max(0, Math.min(p.left + w, avoid.left + avoid.width) - Math.max(p.left, avoid.left))
  const spots =
    view.width < 640
      ? [
          { top: bottom, left: center },
          { top, left: center },
        ]
      : (() => {
          const x = Math.min(Math.max(avoid.left, view.left + GAP), view.left + view.width - w - GAP)
          const y = Math.min(Math.max(avoid.top, top), bottom)
          return [
            { top: avoid.top + avoid.height + GAP, left: x },
            { top: avoid.top - h - GAP, left: x },
            { top: y, left: avoid.left + avoid.width + GAP },
            { top: y, left: avoid.left - w - GAP },
            { top: bottom, left: view.left + view.width - w - GAP * 2 },
            { top, left: view.left + view.width - w - GAP * 2 },
          ].filter((p) => p.top >= top && p.top <= bottom && p.left >= view.left && p.left + w <= view.left + view.width)
        })()
  return spots.reduce((best, p) => (overlap(p) < overlap(best) ? p : best), spots[0] ?? { top: bottom, left: center })
}

/**
 * Pressing the card must not look like a press outside to an open form or window (they would close), and must not
 * take the focus from a field (the phone's keyboard would jump).
 */
function useOwnPresses(card: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = card.current
    if (!el) return
    const stop = (e: Event) => e.stopPropagation()
    const keepFocus = (e: Event) => {
      e.stopPropagation()
      e.preventDefault()
    }
    el.addEventListener("pointerdown", stop)
    el.addEventListener("touchstart", stop, { passive: true })
    el.addEventListener("focusin", stop)
    el.addEventListener("mousedown", keepFocus)
    return () => {
      el.removeEventListener("pointerdown", stop)
      el.removeEventListener("touchstart", stop)
      el.removeEventListener("focusin", stop)
      el.removeEventListener("mousedown", keepFocus)
    }
  }, [card])
}

/** Reads the card while "read it to me" is on */
function useReadAloud(id: string, text: string) {
  const aloud = useGuidePlayer((s) => s.aloud)
  useEffect(() => {
    if (!aloud) return
    useSpeech.getState().play(id, [text])
    return () => {
      if (useSpeech.getState().id === id) useSpeech.getState().stop()
    }
  }, [aloud, id, text])
}

const spoken = (title: string, text: string) => `${title.replace(/…$/, ".")}${/[.?!…]$/.test(title) ? "" : "."} ${text}`

function StepCard({ guide, step, index, onAdvance, onBack }: { guide: Guide; step: GuideStep; index: number; onAdvance: (found: boolean) => void; onBack?: () => void }) {
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const pressed = useRef(false)
  const [found, setFound] = useState<"looking" | "yes" | "no">("looking")
  const { pathname } = useLocation()
  const restart = useGuidePlayer((s) => s.start)
  const aloud = useGuidePlayer((s) => s.aloud)

  // The newest onAdvance for the listeners below, and only one move per step
  const moved = useRef(false)
  const latest = useRef(onAdvance)
  useEffect(() => {
    latest.current = onAdvance
  }, [onAdvance])
  const move = useCallback((wasThere: boolean) => {
    if (moved.current) return
    moved.current = true
    latest.current(wasThere)
  }, [])

  // Follow the target: it can appear late, scroll, or move when the page changes
  useEffect(() => {
    let frame = 0
    let el: HTMLElement | undefined
    let area: HTMLElement | undefined
    let lookedAt = 0
    let missingSince = performance.now()
    let scrolled = false
    let wasThere = false
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - lookedAt > 150 || (el && !el.isConnected)) {
        el = findTarget(step.target)
        area = el && step.area ? findTarget(step.area) : undefined
        lookedAt = now
      }
      if (el) {
        missingSince = now
        wasThere = true
        setFound("yes")
        if (!scrolled) {
          scrolled = true
          const r = el.getBoundingClientRect()
          const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
          el.scrollIntoView({ block: r.height > window.innerHeight * 0.5 ? "start" : "center", behavior: calm ? "auto" : "smooth" })
        }
      } else if (now - missingSince > 400 && wasThere && step.on === "gone" && pressed.current) {
        return move(true)
      } else if (step.optional && now - missingSince > 500) {
        // The page is already open, so what isn't here now isn't coming
        return move(false)
      } else if (now - missingSince > 1200) {
        setFound("no")
      }

      const dialog = openDialog()
      const covered = Boolean(dialog && el && !dialog.contains(el))
      const r = el && !covered ? (area ?? el).getBoundingClientRect() : null
      if (ring.current) {
        ring.current.style.opacity = r ? "1" : "0"
        if (r) {
          ring.current.style.transform = `translate(${r.left - RING}px, ${r.top - RING}px)`
          ring.current.style.width = `${r.width + RING * 2}px`
          ring.current.style.height = `${r.height + RING * 2}px`
        }
      }
      if (card.current) {
        const spot = placeCard(card.current, r ?? (covered ? dialog!.getBoundingClientRect() : null))
        card.current.style.transform = `translate(${Math.round(spot.left)}px, ${Math.round(spot.top)}px)`
        card.current.style.opacity = step.optional && !wasThere ? "0" : "1"
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [move, step])

  // The target was pressed
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(`[data-guide="${step.target}"]`)) return
      pressed.current = true
      if (step.on === "press") window.setTimeout(() => move(true), 0)
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [move, step])

  // A save or a choice opened the next page
  useEffect(() => {
    if (step.on instanceof RegExp && pressed.current && step.on.test(pathname)) move(true)
  }, [move, pathname, step])

  useReadAloud(`guide-${guide.id}-${index}`, spoken(step.title, step.text))
  const missing = found === "no"

  return (
    <>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-[70] rounded-2xl opacity-0 shadow-[0_0_0_3px_var(--primary),0_0_0_7px_color-mix(in_oklab,var(--primary)_35%,transparent),0_0_0_200vmax_rgb(11_16_32/0.5)] transition-opacity duration-200"
      />
      <CardFrame card={card} guide={guide} progress={index / guide.steps.length}>
        <div aria-live="polite">
          <p className="font-heading text-base leading-snug font-bold">{step.title}</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{missing ? (step.missing ?? "I can't see it on this screen. Start the guide again, or skip this step.") : step.text}</p>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon-lg" onClick={onBack} aria-label="Step back">
              <ArrowLeft />
            </Button>
          )}
          {canSpeak() && (
            <Button variant="ghost" size="icon-lg" onClick={() => useGuidePlayer.getState().setAloud(!aloud)} aria-pressed={aloud} aria-label={aloud ? "Stop reading the steps aloud" : "Read the steps aloud"} className={cn(aloud && "text-primary")}>
              {aloud ? <Volume2 /> : <VolumeX />}
            </Button>
          )}
          <span className="flex-1" />
          {missing && !step.missing && (
            <Button variant="outline" size="lg" onClick={() => restart(guide.id, aloud)}>
              Start again
            </Button>
          )}
          {step.on === "next" && !missing ? (
            <Button size="lg" className="min-w-24" onClick={() => move(found === "yes")}>
              Next
            </Button>
          ) : (
            <Button variant="ghost" size="lg" className="text-muted-foreground" onClick={() => move(found === "yes")}>
              Skip
            </Button>
          )}
        </div>
      </CardFrame>
    </>
  )
}

function DoneCard({ guide }: { guide: Guide }) {
  const card = useRef<HTMLDivElement>(null)
  const stop = useGuidePlayer((s) => s.stop)
  useReadAloud(`guide-${guide.id}-done`, spoken(guide.done.title, guide.done.text))
  useEffect(() => {
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      if (!card.current) return
      const spot = placeCard(card.current, null)
      card.current.style.transform = `translate(${Math.round(spot.left)}px, ${Math.round(spot.top)}px)`
      card.current.style.opacity = "1"
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <CardFrame card={card} guide={guide} progress={1}>
      <div className="flex items-start gap-3" aria-live="polite">
        <CircleCheckBig className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />
        <div>
          <p className="font-heading text-base leading-snug font-bold">{guide.done.title}</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{guide.done.text}</p>
        </div>
      </div>
      <Button size="lg" className="mt-3 w-full" onClick={stop}>
        Done
      </Button>
    </CardFrame>
  )
}

function CardFrame({ card, guide, progress, children }: { card: RefObject<HTMLDivElement | null>; guide: Guide; progress: number; children: React.ReactNode }) {
  const stop = useGuidePlayer((s) => s.stop)
  useOwnPresses(card)
  return (
    <div
      ref={card}
      role="region"
      aria-label={`Guide: ${guide.title}`}
      className="pointer-events-auto fixed top-0 left-0 z-[71] w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-2xl border border-primary/30 bg-card p-4 opacity-0 shadow-[0_16px_48px_rgb(11_16_32/0.35)] transition-[transform,opacity] duration-200 motion-reduce:transition-none"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-muted" aria-hidden>
        <div className="h-full bg-brand-gradient transition-[width] duration-300" style={{ width: `${Math.max(4, progress * 100)}%` }} />
      </div>
      <button type="button" onClick={stop} aria-label="End the guide" className="absolute top-2 right-1.5 grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
        <X className="size-4.5" aria-hidden />
      </button>
      <div className="pr-8">
        <p className="mb-1 truncate text-xs font-semibold text-primary">{guide.title}</p>
      </div>
      {children}
    </div>
  )
}
