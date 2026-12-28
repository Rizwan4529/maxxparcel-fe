import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AmountRows } from "@/components/admin/catalogue/AmountRows"
import { AUCTIONS_KEY } from "@/lib/admin/auctions"
import { PRODUCTS_KEY, moveProducts, type ProductRow } from "@/lib/admin/catalogue"
import { useAdminMutation } from "@/lib/admin/query"

const valid = (price: string) => /^\d+(\.\d{1,2})?$/.test(price) && Number(price) > 0

/** Out of the auction and back on sale. It asks for the price, because the one it has is only its starting bid. */
export function BuyNowDialog({ products, onClose, onDone }: { products: ProductRow[] | null; onClose: () => void; onDone?: () => void }) {
  return (
    <Dialog open={products !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-md">
        {products && <BuyNowForm key={products.map((p) => p.id).join()} products={products} onClose={onClose} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  )
}

function BuyNowForm({ products, onClose, onDone }: { products: ProductRow[]; onClose: () => void; onDone?: () => void }) {
  const [prices, setPrices] = useState<Record<number, string>>(() => Object.fromEntries(products.map((p) => [p.id, String(Number(p.starting_price) || "")])))
  const [tried, setTried] = useState(false)
  const move = useAdminMutation(moveProducts, { invalidate: [PRODUCTS_KEY, AUCTIONS_KEY] })
  const wrong = products.some((p) => !valid(prices[p.id]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (wrong) return
    try {
      await move.mutateAsync({ action: "buy_now", products: products.map((p) => ({ product: p.id, price: prices[p.id] })) })
      onDone?.()
      onClose()
    } catch {
      // The server's reason was shown; the dialog stays open
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="border-b p-5 pr-12 text-left">
        <DialogTitle className="font-heading text-lg font-extrabold">Move to Buy It Now</DialogTitle>
        <DialogDescription>{products.length > 1 ? "They leave their auction" : "It leaves its auction"} and can be bought right away at this price.</DialogDescription>
      </DialogHeader>
      <fieldset className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-5">
        <legend className="sr-only">Price</legend>
        <p className="mb-2 text-sm font-medium text-foreground/85">Price ($), filled in with the starting bid</p>
        <AmountRows products={products} values={prices} onChange={setPrices} invalid={(price) => tried && !valid(price)} inputMode="decimal" />
        {tried && wrong && (
          <p role="alert" className="text-[0.8rem] text-destructive">
            Enter a price above $0, like 49.99.
          </p>
        )}
      </fieldset>
      <DialogFooter className="m-0 flex-row justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" className="h-11" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 px-5" disabled={move.isPending}>
          {move.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Put on sale
        </Button>
      </DialogFooter>
    </form>
  )
}
