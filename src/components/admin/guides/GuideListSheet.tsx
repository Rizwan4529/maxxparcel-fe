import { ChevronRight, CirclePlay } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useMediaQuery } from "@/hooks/use-media-query"
import { guidesFor } from "@/lib/admin/guides"
import { useAdminAuthStore } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"
import { cn } from "@/lib/utils"

/** "Show me how": the list of guides, from the ? button, the More menu and the home page. */
export function GuideListSheet() {
  const open = useGuidePlayer((s) => s.listOpen)
  const close = useGuidePlayer((s) => s.closeList)
  const start = useGuidePlayer((s) => s.start)
  const permissions = useAdminAuthStore((s) => s.permissions)
  const phone = useMediaQuery("(width < 48rem)")
  const guides = guidesFor(permissions)
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side={phone ? "bottom" : "right"} className={cn("gap-0 p-0", phone ? "max-h-[88dvh] rounded-t-3xl" : "w-full sm:max-w-md")}>
        <SheetHeader className="px-5 pt-5 pr-14 pb-3 text-left">
          <SheetTitle className="font-heading text-xl font-extrabold">Show me how</SheetTitle>
          <SheetDescription>Choose what you want to do. I'll light up each button to press, one at a time.</SheetDescription>
        </SheetHeader>
        <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {guides.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => start(g.id)} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-base font-medium transition-colors hover:bg-muted active:bg-muted">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <CirclePlay className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 leading-snug">{g.title}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {!guides.length && <p className="px-5 pb-6 text-sm text-muted-foreground">There are no guides for what your role can do yet.</p>}
      </SheetContent>
    </Sheet>
  )
}
