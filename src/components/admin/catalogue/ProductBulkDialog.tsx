import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SelectField, TextField } from "@/components/checkout/Fields"
import type { BulkChange, Category, TagRef } from "@/lib/admin/catalogue"
import { categoryTree } from "@/lib/admin/catalogue"
import { cn } from "@/lib/utils"

export type BulkMode = "category" | "tag" | "price"

const PRICE_MODES = [
  { code: "percent", name: "By a percentage", hint: "-10 lowers prices by 10%, 5 raises them by 5%" },
  { code: "amount", name: "By an amount", hint: "-5 takes $5 off each price, 20 adds $20" },
  { code: "set", name: "Set one price", hint: "Every selected product gets this price" },
] as const

/** Category, tag or price change for the selected products (show/hide and delete are one click in the bulk bar). */
export function ProductBulkDialog({
  mode,
  count,
  categories,
  tags,
  onClose,
  onApply,
}: {
  mode: BulkMode | null
  count: number
  categories: Category[]
  tags: TagRef[]
  onClose: () => void
  onApply: (change: BulkChange) => Promise<unknown>
}) {
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {mode && <BulkForm key={mode} mode={mode} count={count} categories={categories} tags={tags} onClose={onClose} onApply={onApply} />}
      </DialogContent>
    </Dialog>
  )
}

function BulkForm({
  mode,
  count,
  categories,
  tags,
  onClose,
  onApply,
}: {
  mode: BulkMode
  count: number
  categories: Category[]
  tags: TagRef[]
  onClose: () => void
  onApply: (change: BulkChange) => Promise<unknown>
}) {
  const [category, setCategory] = useState("")
  const [tag, setTag] = useState("")
  const [priceMode, setPriceMode] = useState<BulkChange["price_mode"]>("percent")
  const [amount, setAmount] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const what = count === 1 ? "1 product" : `${count} products`

  const titles: Record<BulkMode, string> = { category: "Move to a category", tag: "Change the tag", price: "Change prices" }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let change: BulkChange
    if (mode === "category") {
      if (!category) return setError("Choose a category.")
      change = { category: Number(category) }
    } else if (mode === "tag") {
      change = { tag: tag ? Number(tag) : null }
    } else {
      const value = amount.trim()
      if (!/^-?\d+(\.\d{1,2})?$/.test(value)) return setError("Enter a number, like -10 or 25.")
      if (priceMode === "set" && Number(value) <= 0) return setError("Enter a price above 0.")
      change = { price_mode: priceMode, price_value: value }
    }
    setBusy(true)
    try {
      await onApply(change)
      onClose()
    } catch {
      // toasted; the dialog stays open
    } finally {
      setBusy(false)
    }
  }

  const tree = categoryTree(categories)
  const hint = PRICE_MODES.find((m) => m.code === priceMode)?.hint

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-heading text-lg font-extrabold">{titles[mode]}</DialogTitle>
        <DialogDescription>Applies to {what}. Each change is saved in the activity log.</DialogDescription>
      </DialogHeader>

      {mode === "category" && (
        <SelectField
          label="Category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setError(null)
          }}
          error={error ?? undefined}
          options={[
            { code: "", name: "Choose a category" },
            ...tree.flatMap((c) => [{ code: String(c.id), name: c.name }, ...c.children.map((s) => ({ code: String(s.id), name: `— ${s.name}` }))]),
          ]}
        />
      )}

      {mode === "tag" && (
        <SelectField
          label="Tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          options={[{ code: "", name: "No tag (remove it)" }, ...tags.map((t) => ({ code: String(t.id), name: t.name }))]}
        />
      )}

      {mode === "price" && (
        <div className="space-y-4">
          <div role="radiogroup" aria-label="How to change prices" className="grid gap-2">
            {PRICE_MODES.map((m) => (
              <button
                key={m.code}
                type="button"
                role="radio"
                aria-checked={priceMode === m.code}
                onClick={() => setPriceMode(m.code)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                  priceMode === m.code ? "border-primary bg-secondary font-semibold" : "hover:border-primary/40",
                )}
              >
                <span className={cn("grid size-4 place-items-center rounded-full border-2", priceMode === m.code ? "border-primary" : "border-input")} aria-hidden>
                  {priceMode === m.code && <span className="size-1.5 rounded-full bg-primary" />}
                </span>
                {m.name}
              </button>
            ))}
          </div>
          <TextField
            label={priceMode === "percent" ? "Percent" : "Amount (USD)"}
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError(null)
            }}
            error={error ?? undefined}
            hint={hint}
            placeholder={priceMode === "percent" ? "-10" : "25.00"}
          />
          <p className="text-xs text-muted-foreground">Products in an auction keep their starting bid; change those from the auction.</p>
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" className="h-10" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-5" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Apply to {what}
        </Button>
      </DialogFooter>
    </form>
  )
}
