import { useState } from "react"
import { useQueryClient, type QueryKey } from "@tanstack/react-query"
import { ForceDeleteDialog, type Noun } from "@/components/admin/ForceDeleteDialog"
import { blockedFrom, type DeleteBlocked } from "@/lib/admin/force-delete"
import { ATTENTION_KEY } from "@/lib/admin/query"
import { errorMessage, type ApiEnvelope } from "@/lib/api"
import { toast } from "@/lib/toast"

/**
 * A delete that asks a second question when the server refuses it. `start(ids)` goes in a ConfirmDialog's onConfirm:
 * a normal delete; if some items are blocked it resolves (the first dialog closes) and the force dialog opens with
 * why. Any other failure shows its message and rejects (the first dialog stays open). Render `dialog` once.
 */
export function useForceDelete({ run, noun, invalidate = [], onDeleted }: { run: (ids: number[], force: boolean) => Promise<ApiEnvelope<unknown>>; noun: Noun; invalidate?: QueryKey[]; onDeleted?: (ids: number[]) => void }) {
  const client = useQueryClient()
  const [blocked, setBlocked] = useState<DeleteBlocked | null>(null)
  const [busy, setBusy] = useState<"others" | "force" | null>(null)

  const done = async ({ message }: ApiEnvelope<unknown>, ids: number[]) => {
    if (message) toast.success(message)
    await Promise.all([...invalidate, ATTENTION_KEY].map((queryKey) => client.invalidateQueries({ queryKey })))
    onDeleted?.(ids)
  }

  const start = async (ids: number[]) => {
    if (!ids.length) return
    try {
      await done(await run(ids, false), ids)
    } catch (error) {
      const refused = blockedFrom(error)
      if (refused) return setBlocked(refused)
      toast.error(errorMessage(error))
      throw error
    }
  }

  const again = async (ids: number[], force: boolean) => {
    setBusy(force ? "force" : "others")
    try {
      await done(await run(ids, force), ids)
      setBlocked(null)
    } catch (error) {
      // Something changed meanwhile (a bid came in, an auction ended): show the new picture
      const refused = blockedFrom(error)
      if (refused) setBlocked(refused)
      toast.error(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const dialog = <ForceDeleteDialog blocked={blocked} noun={noun} busy={busy} onCancel={() => setBlocked(null)} onDeleteOthers={(ids) => void again(ids, false)} onForce={(ids) => void again(ids, true)} />
  return { start, dialog, open: !!blocked }
}
