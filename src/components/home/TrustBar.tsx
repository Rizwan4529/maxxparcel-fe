import { Headphones, RotateCcw, ShieldCheck, Truck } from "lucide-react"
import { STORE } from "@/lib/store-config"

const items = [
  { Icon: ShieldCheck, title: "Secure payment", text: "Encrypted checkout with Stripe" },
  { Icon: Truck, title: "Fast delivery", text: `Free shipping over $${STORE.freeShippingThreshold}` },
  { Icon: RotateCcw, title: "Easy returns", text: `${STORE.returnDays} days to change your mind` },
  { Icon: Headphones, title: "24/7 support", text: "Real people, day and night" },
]

export function TrustBar() {
  return (
    <section aria-label="Why shop with us" className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border shadow-soft lg:grid-cols-4">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-center gap-3 bg-card p-4 sm:gap-4 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary sm:size-11">
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold sm:text-[0.95rem]">{title}</p>
              <p className="text-xs text-muted-foreground sm:text-sm">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
