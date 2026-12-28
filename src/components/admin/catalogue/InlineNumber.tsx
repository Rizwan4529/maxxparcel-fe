import { useState, type ReactNode } from "react"
import { Check, Loader2, Pencil, X } from "lucide-react"
import { G } from "@/lib/admin/guide-targets"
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
  guide,
  field,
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
  /** Name for the click-by-click guides */
  guide?: string
  /** On phone cards: a full-width button with this name over the value, and a pencil that always shows */
  field?: { name: string }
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

  const start = () => {
    setDraft(String(value))
    setEditing(true)
  }

  if (field && !editing)
    return (
      <button
        type="button"
        data-guide={guide}
        onClick={(e) => {
          e.stopPropagation()
          start()
        }}
        className="flex min-h-14 min-w-0 items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2 text-left transition-colors active:bg-muted"
        aria-label={`Change the ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
      >
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{field.name}</span>
          <span className="block truncate">{display}</span>
        </span>
        <Pencil className="size-4 shrink-0 text-primary" aria-hidden />
      </button>
    )

  if (field)
    return (
      <form
        data-guide={G.inlineEdit}
        className="col-span-2 flex items-end gap-2"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs text-muted-foreground">New {field.name.toLowerCase()}</span>
          <input
            autoFocus
            onFocus={(e) => e.target.select()}
            inputMode={decimals ? "decimal" : "numeric"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={label}
            aria-invalid={!valid}
            className={cn("h-12 w-full rounded-xl border bg-background px-3 text-base font-semibold tabular-nums outline-none focus:border-primary focus:ring-4 focus:ring-primary/15", !valid && "border-error focus:ring-error/20")}
          />
        </label>
        <button type="submit" data-guide={G.inlineSave} disabled={!valid || busy} className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Save
        </button>
        <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="grid size-12 shrink-0 place-items-center rounded-xl border">
          <X className="size-4" aria-hidden />
        </button>
      </form>
    )

  if (!editing) {
    return (
      <button
        type="button"
        data-guide={guide}
        onClick={(e) => {
          e.stopPropagation()
          start()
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
    <div className="flex items-center gap-1" data-guide={G.inlineEdit} onClick={(e) => e.stopPropagation()}>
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
        data-guide={G.inlineSave}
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
