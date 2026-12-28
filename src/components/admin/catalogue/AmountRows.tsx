import { ImageOff } from "lucide-react"
import { inputClass } from "@/components/checkout/Fields"
import type { ProductRow } from "@/lib/admin/catalogue"
import { cn } from "@/lib/utils"

type Amounts = Record<number, string>

/** One dollar box per product, and one that fills them all when there are several. */
export function AmountRows({ products, values, onChange, invalid, inputMode }: { products: ProductRow[]; values: Amounts; onChange: (values: Amounts) => void; invalid: (value: string) => boolean; inputMode: "numeric" | "decimal" }) {
  return (
    <>
      {products.length > 1 && (
        <div className="flex items-center justify-between gap-3 border-b pb-3">
          <label htmlFor="amount-all" className="text-sm text-muted-foreground">
            The same for all
          </label>
          <input
            id="amount-all"
            inputMode={inputMode}
            placeholder="$"
            className={cn(inputClass, "w-28 text-right tabular-nums")}
            onChange={(e) => {
              const amount = e.target.value.trim()
              if (amount) onChange(Object.fromEntries(products.map((p) => [p.id, amount])))
            }}
          />
        </div>
      )}
      <ul className="space-y-2">
        {products.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            {p.thumbnail ? (
              <img src={p.thumbnail} alt="" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
                <ImageOff className="size-4" aria-hidden />
              </span>
            )}
            <label htmlFor={`amount-${p.id}`} className="line-clamp-2 min-w-0 flex-1 text-sm font-medium">
              {p.title}
            </label>
            <input
              id={`amount-${p.id}`}
              inputMode={inputMode}
              value={values[p.id]}
              onChange={(e) => onChange({ ...values, [p.id]: e.target.value.trim() })}
              aria-invalid={invalid(values[p.id])}
              className={cn(inputClass, "w-28 shrink-0 text-right tabular-nums")}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
