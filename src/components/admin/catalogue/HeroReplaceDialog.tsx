import { useState } from "react"
import { ImageIcon, Repeat2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export type HeroPickRef = { id: number; title: string; image: string | null }

/**
 * The hero already has its 10 picks: a new one only goes in by replacing one of them (never dropped silently).
 * Used by the product and coin form and by Settings > Homepage.
 */
export function HeroReplaceDialog({
  open,
  adding,
  picks,
  max,
  onReplace,
  onCancel,
}: {
  open: boolean
  adding: string
  picks: HeroPickRef[]
  max: number
  onReplace: (id: number) => void
  onCancel: () => void
}) {
  const [chosen, setChosen] = useState<number | null>(null)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="border-b px-5 pt-5 pb-4 text-left">
          <DialogTitle className="font-heading text-lg font-extrabold">The hero is full</DialogTitle>
          <DialogDescription>
            {max} products are already picked. Choose the one “{adding}” replaces. It goes to the end of the list.
          </DialogDescription>
        </DialogHeader>
        <ol role="radiogroup" aria-label="Pick to replace" className="max-h-[min(60vh,26rem)] space-y-1 overflow-y-auto p-2">
          {picks.map((pick, index) => (
            <li key={pick.id}>
              <button
                type="button"
                role="radio"
                aria-checked={chosen === pick.id}
                onClick={() => setChosen(pick.id)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary",
                  chosen === pick.id && "border-destructive/40 bg-destructive/[0.06] hover:bg-destructive/[0.08]",
                )}
              >
                <span className="w-5 shrink-0 text-center font-price text-sm text-muted-foreground">{index + 1}</span>
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
                  {pick.image ? <img src={pick.image} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4 text-muted-foreground" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{pick.title}</span>
                {chosen === pick.id && <span className="shrink-0 text-xs font-semibold text-destructive">Leaves the hero</span>}
              </button>
            </li>
          ))}
        </ol>
        <DialogFooter className="border-t px-5 py-4 max-sm:action-row">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={chosen === null} onClick={() => chosen !== null && onReplace(chosen)}>
            <Repeat2 data-icon="inline-start" /> Replace it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
