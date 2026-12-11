import { useId, useState, type FormEvent } from "react"
import { Loader2, Tag, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cartSubtotal, useCartStore } from "@/stores/cart"
import { checkPromo } from "@/lib/orders"
import { errorMessage } from "@/lib/api"

/** Promo code input, checked by the server (the demo catalogue's seed adds MAXX10 for 10% off). */
export function PromoCodeField() {
  const id = useId()
  const promoCode = useCartStore((s) => s.promoCode)
  const promo = useCartStore((s) => s.promo)
  const setPromo = useCartStore((s) => s.setPromo)
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const apply = async (e: FormEvent) => {
    e.preventDefault()
    if (!value.trim()) {
      setError("Enter a promo code.")
      return
    }
    setBusy(true)
    try {
      const found = await checkPromo(value.trim(), cartSubtotal(useCartStore.getState().items))
      setPromo({ code: found.code, percent: found.percent, label: found.label })
      setValue("")
      setError(null)
    } catch (err) {
      setError(errorMessage(err) || `“${value.trim()}” isn't a valid code. Check the spelling and try again.`)
    } finally {
      setBusy(false)
    }
  }

  if (promoCode) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/8 px-3 py-2.5 text-sm">
        <span className="flex items-center gap-2 font-medium text-success-ink">
          <Tag className="size-4" aria-hidden />
          {promoCode} applied{promo ? `: ${promo.label}` : ""}
        </span>
        <button
          type="button"
          onClick={() => setPromo(null)}
          aria-label={`Remove promo code ${promoCode}`}
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={apply} noValidate>
      <label htmlFor={id} className="sr-only">
        Promo code
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError(null)
          }}
          placeholder="Promo code"
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 min-w-0 flex-1 rounded-btn border border-input bg-background px-3 text-sm uppercase outline-none placeholder:normal-case focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive"
        />
        <Button type="submit" variant="outline" className="h-10 rounded-btn px-4 font-semibold" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Apply
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
