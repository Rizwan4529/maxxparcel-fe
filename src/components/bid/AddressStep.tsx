import { useState } from "react"
import { MapPin, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AddressForm } from "@/components/account/AddressBook"
import { countryName } from "@/lib/checkout-schema"
import type { ApiAddress } from "@/lib/orders"
import { cn } from "@/lib/utils"
import { addressLine } from "@/lib/bid-format"

/** Step 2 (physical lots only): where the lot ships if this bid wins. */
export function AddressStep({
  addresses,
  error,
  chosenId,
  onChoose,
  onAdded,
  onNext,
}: {
  addresses: ApiAddress[] | null
  error: string | null
  chosenId: number | null
  onChoose: (id: number) => void
  onAdded: (address: ApiAddress) => void
  onNext: () => void
}) {
  const [adding, setAdding] = useState(false)
  const list = addresses ?? []
  const showForm = adding || (addresses !== null && list.length === 0) || !!error

  if (addresses === null && !error) {
    return <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading your addresses" />
  }

  return (
    <div className="space-y-4">
      {list.length > 0 && !adding && (
        <div role="radiogroup" aria-label="Ship to" className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {list.map((a) => {
            const selected = chosenId === a.id
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChoose(a.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border bg-card p-3.5 text-left transition-colors",
                  selected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/40",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <MapPin className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {a.full_name}
                    {a.is_default && <span className="ml-2 rounded-full bg-primary/12 px-2 py-0.5 text-xs font-semibold text-primary">Default</span>}
                  </span>
                  <span className="block text-sm text-muted-foreground">{addressLine(a)}</span>
                  {a.country && <span className="block text-xs text-muted-foreground">{countryName(a.country.iso2 ?? a.country.code)}</span>}
                </span>
                <span
                  className={cn("mt-1 size-4 shrink-0 rounded-full border-2", selected ? "border-[5px] border-primary" : "border-muted-foreground/40")}
                  aria-hidden
                />
              </button>
            )
          })}
        </div>
      )}

      {list.length > 0 && !adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed p-3.5 text-left text-sm font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-secondary/40"
        >
          <Plus className="size-4" aria-hidden /> Add a new address
        </button>
      )}

      {showForm && (
        <div className="space-y-3">
          {error && <p className="text-sm text-muted-foreground">We couldn't load your saved addresses, so add one below.</p>}
          <AddressForm
            address={null}
            first={list.length === 0}
            submitLabel="Save and continue"
            onSaved={(saved) => {
              setAdding(false)
              if (saved) {
                onAdded(saved)
                onNext()
              }
            }}
          />
          {adding && (
            <Button type="button" variant="ghost" className="w-full" onClick={() => setAdding(false)}>
              Back to saved addresses
            </Button>
          )}
        </div>
      )}

      {!showForm && (
        <Button size="xl" className="w-full" disabled={chosenId === null} onClick={onNext}>
          Continue
        </Button>
      )}
    </div>
  )
}
