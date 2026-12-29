import { useEffect, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useBlocker } from "react-router-dom"
import { Check, CheckCheck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"

type Props = {
  count: number
  all: boolean
  onAll: () => void
  onClear: () => void
  /** What can be done with the ticked ones */
  children: ReactNode
}

/**
 * The bar while items are being ticked after a press and hold: how many, all or none, and what to do with them.
 * It sits over the phone's menu bar; the Back button closes it before leaving the page.
 */
export function SelectBar(props: Props) {
  const { onClear } = props
  const blocker = useBlocker(({ historyAction }) => historyAction === "POP")
  const clear = useRef(onClear)
  useEffect(() => {
    clear.current = onClear
  })
  useEffect(() => {
    if (blocker.state !== "blocked") return
    blocker.reset()
    clear.current()
  }, [blocker])

  return (
    <>
      {/* Room to scroll the last items clear of the bar */}
      <div className="h-32" aria-hidden />
      {createPortal(
        <div
          role="region"
          aria-label="Selected items"
          className="fixed inset-x-0 bottom-0 z-40 animate-in rounded-t-3xl border-t bg-card pt-2 pr-[calc(1rem+env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))] shadow-[0_-8px_30px_rgb(11_16_32/0.14)] duration-200 slide-in-from-bottom motion-reduce:animate-none md:mx-auto md:max-w-2xl md:border-x lg:bottom-6 lg:rounded-3xl lg:border lg:pb-3"
        >
          <Content {...props} />
        </div>,
        document.body,
      )}
    </>
  )
}

/** The same bar inside a dialog, or a page that already asks before Back leaves it: it follows its list. */
export function InlineSelectBar({ className, ...props }: Props & { className?: string }) {
  return (
    <div role="region" aria-label="Selected items" className={cn("sticky bottom-2 z-20 rounded-2xl border border-primary/30 bg-card px-3 pt-1.5 pb-3 shadow-lift", className)}>
      <Content {...props} />
    </div>
  )
}

function Content({ count, all, onAll, onClear, children }: Props) {
  return (
    <>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" className="-ml-2" onClick={onClear} aria-label="Stop selecting">
          <X />
        </Button>
        <p className="min-w-0 flex-1 text-base font-bold tabular-nums" aria-live="polite">
          {formatCount(count)} selected
        </p>
        <Button type="button" variant="ghost" size="sm" className="-mr-2 text-primary" onClick={onAll}>
          <CheckCheck data-icon="inline-start" /> {all ? "Select none" : "Select all"}
        </Button>
      </div>
      {count > 0 ? (
        <div className="mt-1.5 flex action-row gap-2">{children}</div>
      ) : (
        <p className="pb-2 text-sm text-muted-foreground">Tap the ones you want.</p>
      )}
    </>
  )
}

/** The tick on an item while several are being ticked. The tap itself is handled by the whole item. */
export function PickMark({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-6 shrink-0 animate-in place-items-center rounded-full border-2 transition-colors zoom-in-50", on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40 bg-card", className)}
    >
      {on && <Check className="size-4" strokeWidth={3} />}
    </span>
  )
}
