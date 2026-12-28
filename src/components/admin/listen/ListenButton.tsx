import { useEffect, useState, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, BookOpenText, CircleHelp, CirclePlay, GraduationCap, Newspaper, Pause, Play, Square, Volume2, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useAttention } from "@/hooks/admin/use-admin-nav"
import { useMediaQuery } from "@/hooks/use-media-query"
import { OVERVIEW_KEY, getOverview, presetRange } from "@/lib/admin/analytics"
import { G } from "@/lib/admin/guide-targets"
import { guidesFor } from "@/lib/admin/guides"
import { guideIdsFor, guideTalk, newsTalk, nextTalk, pageTalk, type Talk } from "@/lib/admin/listen"
import { findAdminItem } from "@/lib/admin/nav"
import { P } from "@/lib/admin/permissions"
import { formatPrice } from "@/lib/format"
import { useAdminAuthStore, useCan } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"
import { usePageSpeechStore } from "@/stores/page-speech"
import { SPEEDS, useSpeech } from "@/stores/speech"
import { cn } from "@/lib/utils"

const isGuide = (id: string | null) => id?.startsWith("guide-")

/** The header's Listen button: opens the choices, and stops whatever is being read. */
export function ListenButton() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const reading = useSpeech((s) => s.status !== "idle")
  const phone = useMediaQuery("(width < 48rem)")

  // What was said is about the page that was open. A guide goes from page to page, so it keeps talking.
  useEffect(
    () => () => {
      if (!isGuide(useSpeech.getState().id)) useSpeech.getState().stop()
    },
    [pathname],
  )

  const press = () => {
    if (!reading) return setOpen(true)
    useGuidePlayer.getState().setAloud(false)
    useSpeech.getState().stop()
  }

  const title = "Listen"
  const text = "Choose what you want to hear."
  return (
    <>
      <button
        type="button"
        data-guide={G.listen}
        onClick={press}
        aria-haspopup={reading ? undefined : "dialog"}
        aria-label={reading ? "Stop reading" : "Listen"}
        className={cn(
          "inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors sm:px-3.5",
          reading ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/70",
        )}
      >
        {reading ? <Square className="size-4 fill-current" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
        <span className="hidden sm:inline">{reading ? "Stop" : "Listen"}</span>
      </button>
      {phone ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-3xl p-0">
            <SheetHeader className="px-5 pt-5 pr-14 pb-3 text-left">
              <SheetTitle className="font-heading text-xl font-extrabold">{title}</SheetTitle>
              <SheetDescription>{text}</SheetDescription>
            </SheetHeader>
            <ListenPanel onClose={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="flex max-h-[85vh] flex-col gap-0 rounded-2xl p-0 sm:max-w-lg">
            <DialogHeader className="px-5 pt-5 pr-14 pb-3 text-left">
              <DialogTitle className="text-xl">{title}</DialogTitle>
              <DialogDescription>{text}</DialogDescription>
            </DialogHeader>
            <ListenPanel onClose={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

type Option = { id: string; title: string; text: string; Icon: LucideIcon; talk: Talk | null; guideId?: string }

function ListenPanel({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const permissions = useAdminAuthStore((s) => s.permissions)
  const attention = useAttention()
  const page = usePageSpeechStore()
  const { id, index, status, rate, failed, play, pause, resume, stop, setRate } = useSpeech()
  const startGuide = useGuidePlayer((s) => s.start)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const path = findAdminItem(pathname)?.path

  const canSales = useCan(P.dashboard)
  const range = presetRange("today")
  const today = useQuery({ queryKey: [...OVERVIEW_KEY, range.from, range.to], queryFn: ({ signal }) => getOverview(range, signal), enabled: canSales })
  const kpis = today.data?.kpis
  const hasCounts = Boolean(attention && Object.keys(attention).length)

  const options: Option[] = [
    { id: "page", title: "Read this page to me", text: "What it's for and what's on it", Icon: BookOpenText, talk: { sentences: [...pageTalk(pathname), ...page.facts] } },
  ]
  if (page.next) options.push({ id: "next", title: "What should I do next?", text: "For the order that's open", Icon: ArrowRight, talk: { sentences: page.next } })
  else if (hasCounts) options.push({ id: "next", title: "What should I do next?", text: "The most important thing first", Icon: ArrowRight, talk: nextTalk(attention!) })
  const here = guideIdsFor(path ?? "")
  for (const g of guidesFor(permissions).filter((g) => here.includes(g.id)))
    options.push({ id: `teach-${g.id}`, title: `Teach me: ${g.title.charAt(0).toLowerCase()}${g.title.slice(1)}`, text: "The steps, one by one", Icon: GraduationCap, talk: { sentences: guideTalk(g) }, guideId: g.id })
  if (canSales || hasCounts)
    options.push({
      id: "news",
      title: "What's new today?",
      text: "Orders, customers and messages",
      Icon: Newspaper,
      // Reading has to start with the press itself (iPhones insist), so the numbers are loaded before
      talk: today.isLoading ? null : newsTalk(kpis && { orders: kpis.orders.current, revenue: kpis.revenue && formatPrice(Number(kpis.revenue.current)), newCustomers: kpis.new_customers.current }, attention),
    })

  const chosen = options.find((o) => o.id === chosenId)
  const active = chosen && id === chosen.id

  const choose = (o: Option) => {
    if (!o.talk) return
    setChosenId(o.id)
    play(o.id, o.talk.sentences)
  }
  const go = (action: () => void) => {
    stop()
    onClose()
    action()
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <ul className="space-y-2">
          {options.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                disabled={!o.talk}
                onClick={() => choose(o)}
                aria-pressed={chosenId === o.id}
                className={cn("flex min-h-16 w-full items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left transition-colors disabled:opacity-60", chosenId === o.id ? "border-primary bg-primary/6" : "bg-card hover:border-primary/40 active:bg-muted")}
              >
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", chosenId === o.id ? "bg-primary text-primary-foreground" : "bg-secondary text-primary")}>
                  <o.Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug font-semibold">{o.title}</span>
                  <span className="block text-sm text-muted-foreground">{o.talk ? o.text : "Loading…"}</span>
                </span>
                {id === o.id && status === "playing" ? <Bars /> : <CirclePlay className="size-6 shrink-0 text-primary" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>

        {chosen?.talk && (
          <div className="mt-4 rounded-2xl bg-muted/50 p-4">
            {failed && <p className="mb-2 text-sm font-medium text-warning-ink">This device can't read aloud, so here it is in writing.</p>}
            <p className="space-x-1 leading-relaxed">
              {chosen.talk.sentences.map((s, i) => (
                <span key={i} className={cn("rounded transition-colors", active && (i === index ? "bg-primary/15 text-foreground" : "text-muted-foreground"))}>
                  {s}
                </span>
              ))}
            </p>
            {(chosen.talk.link || chosen.guideId) && (
              <div className="mt-3 flex flex-wrap gap-2 max-sm:action-row">
                {chosen.guideId && (
                  <Button size="lg" onClick={() => go(() => startGuide(chosen.guideId!, true))}>
                    <CircleHelp data-icon="inline-start" /> Show me on the screen
                  </Button>
                )}
                {chosen.talk.link && (
                  <Button size="lg" onClick={() => go(() => navigate(chosen.talk!.link!.to))}>
                    {chosen.talk.link.label} <ArrowRight data-icon="inline-end" />
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:rounded-b-2xl">
        {active && status !== "idle" && (
          <div className="flex gap-2 max-sm:w-full">
            <Control onClick={status === "playing" ? pause : resume} Icon={status === "playing" ? Pause : Play}>
              {status === "playing" ? "Pause" : "Go on"}
            </Control>
            <Control onClick={stop} Icon={Square}>
              Stop
            </Control>
          </div>
        )}
        <div className="flex flex-1 items-center gap-3">
          <span className="text-sm font-medium text-muted-foreground">Speed</span>
          <div role="radiogroup" aria-label="Reading speed" className="grid h-11 flex-1 grid-cols-3 rounded-xl bg-muted p-1">
            {SPEEDS.map((s) => (
              <button key={s.rate} type="button" role="radio" aria-checked={rate === s.rate} onClick={() => setRate(s.rate)} className={cn("rounded-lg text-sm font-semibold text-muted-foreground", rate === s.rate && "bg-card text-foreground shadow-sm")}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

function Control({ onClick, Icon, children }: { onClick: () => void; Icon: LucideIcon; children: ReactNode }) {
  return (
    <Button size="xl" variant="outline" className="flex-1" onClick={onClick}>
      <Icon data-icon="inline-start" /> {children}
    </Button>
  )
}

/** "It's talking" */
function Bars() {
  return (
    <span className="flex h-5 w-6 shrink-0 items-center justify-center gap-0.5 text-primary" aria-hidden>
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="h-full w-1 animate-pulse rounded-full bg-current motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </span>
  )
}
