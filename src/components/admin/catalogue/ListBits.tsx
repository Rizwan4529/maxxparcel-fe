import { useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Small parts shared by the Products and Coins lists. */

export const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"

/** A value on a product card that can't be changed there, and why */
export function PlainFact({ name, note, children }: { name: string; note?: string | null; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/50 px-3 py-2">
      <p className="text-xs text-muted-foreground">{name}</p>
      <p className="truncate font-medium">{children}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-muted-foreground uppercase">{label}</p>
      {children}
    </div>
  )
}

/** Commits on blur or Enter, so typing "150" doesn't reload the list three times */
export function PriceInput({ label, placeholder, value, onCommit, pattern = /^\d+(\.\d{1,2})?$/ }: { label: string; placeholder: string; value: string; onCommit: (v: string) => void; pattern?: RegExp }) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  const commit = () => {
    const clean = draft.trim()
    if (clean === value || (clean && !pattern.test(clean))) return
    onCommit(clean)
  }
  return (
    <input
      value={draft}
      inputMode="decimal"
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
      className={cn(selectClass, "w-full min-w-0 tabular-nums")}
    />
  )
}
