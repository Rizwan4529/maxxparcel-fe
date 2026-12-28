import { useState, type ReactNode } from "react"
import { Loader2, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/**
 * Asks before a destructive action (delete, cancel, void). The confirm button shows progress and the dialog stays
 * open on failure, so the person sees the error toast and can try again.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = /delete/i.test(confirmLabel) ? "Keep it" : "Cancel",
  destructive = true,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel?: string
  /** "Keep it" for deletes, "Cancel" for everything else, unless given */
  cancelLabel?: string
  destructive?: boolean
  /** Resolve to close the dialog; reject (or throw) to keep it open */
  onConfirm: () => Promise<unknown>
  /** Extra controls under the description (e.g. where to move things first) */
  children?: ReactNode
}) {
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // The mutation already showed the server's message
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="rounded-2xl p-6 sm:max-w-md">
        <DialogHeader className="flex-row items-start gap-4 text-left">
          {destructive && (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-error/10 text-error">
              <TriangleAlert className="size-5" aria-hidden />
            </span>
          )}
          <div className="space-y-1.5">
            <DialogTitle className="text-lg">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
        </DialogHeader>
        {children && <div className={destructive ? "sm:pl-14" : undefined}>{children}</div>}
        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? "destructive" : "default"} size="lg" className={destructive ? "bg-error text-white hover:bg-error/90 dark:bg-error dark:hover:bg-error/90" : undefined} onClick={() => void confirm()} disabled={busy}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
