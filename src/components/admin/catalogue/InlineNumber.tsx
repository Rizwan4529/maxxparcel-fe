import { useState, type ReactNode } from "react"
import { Check, Loader2, Pencil, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A table cell that turns into a small number field when clicked: Enter or the tick saves, Escape or the cross
 * cancels. Used for quick price and stock edits on the products list.
 */
export function InlineNumber({
  value,
  display,
  label,
  decimals = 2,
  min = 0,
  disabled,
  onSave,
}: {
  value: string | number
  display: ReactNode
  /** e.g. "Price of RTX 4090" */
  label: string
  decimals?: 0 | 2
  min?: number
  disabled?: boolean
  /** Resolve when saved; reject keeps the field open (the error is already toasted) */
  onSave: (value: string) => Promise<unknown>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)

  if (disabled) return <>{display}</>

  const pattern = decimals ? /^\d+(\.\d{1,2})?$/ : /^\d+$/
  const valid = pattern.test(draft.trim()) && Number(draft) >= min

  const save = async () => {
    if (!valid || busy) return
    if (Number(draft) === Number(value)) return setEditing(false)
    setBusy(true)
    try {
      await onSave(decimals ? Number(draft).toFixed(2) : String(Number(draft)))
      setEditing(false)
    } catch {
      // stays open so the value can be fixed
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setDraft(String(value))
          setEditing(true)
        }}
        className="group/inline -mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
        aria-label={`Edit ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
      >
        {display}
        <Pencil className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover/inline:opacity-100 group-focus-visible/inline:opacity-100" aria-hidden />
      </button>
    )
  }

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <input
        autoFocus
        inputMode={decimals ? "decimal" : "numeric"}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void save()
          if (e.key === "Escape") setEditing(false)
        }}
        aria-label={label}
        aria-invalid={!valid}
        className={cn(
          "h-8 w-24 rounded-md border bg-background px-2 text-sm tabular-nums outline-none focus:ring-2 focus:ring-primary/30",
          !valid && "border-error focus:ring-error/20",
        )}
      />
      <button
        type="button"
        onClick={() => void save()}
        disabled={!valid || busy}
        aria-label="Save"
        className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
      </button>
      <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="grid size-7 place-items-center rounded-md hover:bg-muted">
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}
