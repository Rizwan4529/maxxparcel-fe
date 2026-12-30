import { AlertTriangle } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { useCartStore } from "@/stores/cart"
import { cn } from "@/lib/utils"

/** Shown above the cart when some lines can't be bought any more (sold out, removed or no longer for sale). */
export function UnavailableNotice({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null

  const removeAll = () => {
    const { items, flags } = useCartStore.getState()
    const gone = items.filter((i) => flags[i.id]?.unavailable)
    useCartStore.setState({ items: items.filter((i) => !flags[i.id]?.unavailable), flags: {} })
    toast(`${gone.length} ${gone.length === 1 ? "item" : "items"} removed`, { description: "Your cart only has items you can buy now." })
  }

  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm",
        className,
      )}
    >
      <AlertTriangle className="size-4 shrink-0 text-warning-ink" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">
          {count === 1 ? "1 item is" : `${count} items are`} no longer available.
        </span>{" "}
        <span className="text-muted-foreground">It's left out of your total.</span>
      </p>
      <Button size="sm" variant="outline" className="h-8 bg-card" onClick={removeAll}>
        Remove {count === 1 ? "it" : "them"}
      </Button>
    </div>
  )
}
