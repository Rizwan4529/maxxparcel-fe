import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TextField } from "@/components/checkout/Fields"
import { PRODUCTS_KEY, discountProducts, type ProductRow } from "@/lib/admin/catalogue"
import { toLocalInput } from "@/lib/admin/product-form"
import { useAdminMutation } from "@/lib/admin/query"

/** The same discount, with an end date, on the chosen Buy It Now products; or takes their discount off. */
export function DiscountDialog({ products, onClose, onDone }: { products: ProductRow[] | null; onClose: () => void; onDone?: () => void }) {
  return (
    <Dialog open={products !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">{products && <DiscountForm products={products} onClose={onClose} onDone={onDone} />}</DialogContent>
    </Dialog>
  )
}

function DiscountForm({ products, onClose, onDone }: { products: ProductRow[]; onClose: () => void; onDone?: () => void }) {
  const one = products.length === 1 ? products[0] : null
  const [percent, setPercent] = useState(one?.discount ? String(one.discount) : "")
  const [ends, setEnds] = useState(() => toLocalInput(one?.discount_end_date ?? new Date(Date.now() + 7 * 86_400_000).toISOString()))
  const [errors, setErrors] = useState<{ percent?: string; ends?: string }>({})
  const save = useAdminMutation(({ discount, until }: { discount: number | null; until: string | null }) => discountProducts(products.map((p) => p.id), discount, until), { invalidate: [PRODUCTS_KEY] })

  const send = async (discount: number | null, until: string | null) => {
    try {
      await save.mutateAsync({ discount, until })
      onDone?.()
      onClose()
    } catch {
      // The server's reason was shown; the dialog stays open
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(percent)
    const found = {
      percent: Number.isInteger(n) && n >= 1 && n <= 99 ? undefined : "Use a whole percent from 1 to 99.",
      ends: ends && new Date(ends) > new Date() ? undefined : "Choose a time in the future.",
    }
    setErrors(found)
    if (!found.percent && !found.ends) void send(n, new Date(ends).toISOString())
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-heading text-lg font-extrabold">{one ? "Discount" : `Discount ${products.length} coins`}</DialogTitle>
        <DialogDescription className="line-clamp-2">{products.map((p) => p.title).join(", ")}</DialogDescription>
      </DialogHeader>
      <TextField label="Discount (%)" inputMode="numeric" placeholder="e.g. 10" value={percent} onChange={(e) => setPercent(e.target.value.trim())} error={errors.percent} />
      <TextField label="Ends" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} error={errors.ends} />
      {products.some((p) => p.discount) && (
        <Button type="button" variant="ghost" className="h-10 px-3 text-error hover:text-error" disabled={save.isPending} onClick={() => void send(null, null)}>
          Remove the discount
        </Button>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 px-5" disabled={save.isPending}>
          {save.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Set discount
        </Button>
      </DialogFooter>
    </form>
  )
}
