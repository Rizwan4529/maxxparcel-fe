import { useState } from "react"
import { ArrowRight, Ban, Loader2, ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { DeleteBlocked } from "@/lib/admin/force-delete"
import { cn } from "@/lib/utils"

export type Noun = { one: string; many: string }

const count = (n: number, noun: Noun) => `${n} ${n === 1 ? noun.one : noun.many}`

/**
 * The second question after a refused delete: what blocks each item, what deleting anyway does, and the choices
 * (Cancel, "Delete only the other 5", a red "Delete all anyway"). Stays open while deleting; the caller closes it.
 */
export function ForceDeleteDialog({
  blocked,
  noun,
  busy,
  onCancel,
  onDeleteOthers,
  onForce,
}: {
  blocked: DeleteBlocked | null
  noun: Noun
  busy: "others" | "force" | null
  onCancel: () => void
  onDeleteOthers: (ids: number[]) => void
  onForce: (ids: number[]) => void
}) {
  return (
    <Dialog open={!!blocked} onOpenChange={(open) => !open && !busy && onCancel()}>
      {/* Keyed by what was refused, so "I understand" starts unticked each time */}
      {blocked && <Body key={blocked.blocked.map((b) => b.id).join(",")} blocked={blocked} noun={noun} busy={busy} onCancel={onCancel} onDeleteOthers={onDeleteOthers} onForce={onForce} />}
    </Dialog>
  )
}

function Body({ blocked: data, noun, busy, onCancel, onDeleteOthers, onForce }: { blocked: DeleteBlocked; noun: Noun; busy: "others" | "force" | null; onCancel: () => void; onDeleteOthers: (ids: number[]) => void; onForce: (ids: number[]) => void }) {
  const [understood, setUnderstood] = useState(false)
  const forceable = data.blocked.filter((b) => b.forceable)
  const stuck = data.blocked.filter((b) => !b.forceable)
  const risky = forceable.some((b) => b.risky)
  const single = data.total === 1
  const first = data.blocked[0]
  const forceIds = [...data.deletable, ...forceable.map((b) => b.id)]

  const title = single
    ? `“${first.name}” can't be deleted${forceable.length ? " normally" : ""}`
    : data.blocked.length === data.total
      ? `These ${data.total} can't be deleted${forceable.length ? " normally" : ""}`
      : `${data.blocked.length} of ${data.total} can't be deleted${forceable.length ? " normally" : ""}`

  return (
    <DialogContent className="flex max-h-[min(44rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg" showCloseButton={!busy}>
      <DialogHeader className="flex-row items-start gap-4 border-b p-5 text-left sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-error/10 text-error">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-1">
          <DialogTitle className="text-lg leading-snug">{title}</DialogTitle>
          <DialogDescription>
            Nothing has been deleted yet.
            {forceable.length > 0 ? " Here's why, and what deleting anyway does." : " Here's why."}
          </DialogDescription>
        </div>
      </DialogHeader>

      <ul className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain px-5 sm:px-6" aria-label={`${noun.many} that can't be deleted normally`}>
        {data.blocked.map((item) => (
          <li key={item.id} className="py-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-sm font-semibold break-words">{item.name}</p>
              {!item.forceable ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[0.7rem] font-semibold text-muted-foreground">
                  <Ban className="size-3" aria-hidden /> Can't be deleted
                </span>
              ) : item.risky ? (
                <span className="shrink-0 rounded-full bg-error/10 px-2 py-0.5 text-[0.7rem] font-semibold text-error">Needs care</span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[0.8rem] text-muted-foreground">{item.reason}</p>
            {item.forceable && item.effect && (
              <p className={cn("mt-1.5 flex items-start gap-1.5 text-[0.8rem] font-medium", item.risky ? "text-error" : "text-foreground")}>
                <ArrowRight className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{item.effect}</span>
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="space-y-3 border-t bg-muted/30 p-5 sm:p-6">
        {data.deletable.length > 0 && <p className="text-[0.8rem] text-muted-foreground">{count(data.deletable.length, noun)} can be deleted normally.</p>}
        {stuck.length > 0 && forceable.length > 0 && <p className="text-[0.8rem] text-muted-foreground">{count(stuck.length, noun)} stay{stuck.length === 1 ? "s" : ""} whatever you choose.</p>}
        {risky && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-error/30 bg-error/5 p-3 text-sm">
            <Checkbox checked={understood} onCheckedChange={(v) => setUnderstood(v === true)} disabled={!!busy} className="mt-0.5" />
            <span>I understand: live bids are cancelled, or an auction win stays unpaid, and this can't be undone.</span>
          </label>
        )}
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end sm:gap-2">
          <Button variant="outline" size="lg" onClick={onCancel} disabled={!!busy}>
            Cancel
          </Button>
          {data.deletable.length > 0 && (
            <Button variant="outline" size="lg" onClick={() => onDeleteOthers(data.deletable)} disabled={!!busy}>
              {busy === "others" && <Loader2 className="animate-spin" data-icon="inline-start" />}
              Delete only the other {data.deletable.length}
            </Button>
          )}
          {forceable.length > 0 && (
            <Button size="lg" className="bg-error text-white hover:bg-error/90 dark:bg-error dark:hover:bg-error/90" onClick={() => onForce(forceIds)} disabled={!!busy || (risky && !understood)}>
              {busy === "force" && <Loader2 className="animate-spin" data-icon="inline-start" />}
              {single ? "Delete anyway" : stuck.length ? `Delete ${forceIds.length} anyway` : "Delete all anyway"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </DialogContent>
  )
}
