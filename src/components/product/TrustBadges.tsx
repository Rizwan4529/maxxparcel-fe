import { BadgeCheck, Lock, RefreshCcw, RotateCcw, ShieldCheck, Sparkles } from "lucide-react"
import type { Product } from "@/data/types"
import { STORE } from "@/lib/store-config"
import { cn } from "@/lib/utils"

function warrantyFor(product: Product) {
  const typed = product.specs.find((s) => s.label === "Warranty")?.value
  // Coins don't come with a manufacturer's warranty
  return typed ?? (/coin/i.test(product.category) ? null : "1 year")
}

export function TrustBadges({ product }: { product: Product }) {
  const warranty = warrantyFor(product)
  const items =
    product.type === "service"
      ? [
          { Icon: Lock, title: "Secure checkout", text: "Encrypted payment with Stripe" },
          { Icon: RefreshCcw, title: "Revisions included", text: "We refine it until it's right" },
          { Icon: Sparkles, title: "Happiness guarantee", text: "Full refund before work starts" },
        ]
      : [
          { Icon: Lock, title: "Secure checkout", text: "Encrypted payment with Stripe" },
          { Icon: RotateCcw, title: `${STORE.returnDays}-day returns`, text: "Free return label, no hassle" },
          ...(warranty ? [{ Icon: ShieldCheck, title: `${warranty} warranty`, text: "Covered by the manufacturer" }] : []),
        ]

  return (
    <ul className={cn("grid gap-3", items.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")} aria-label="Our promises">
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 rounded-2xl border bg-card p-4 sm:flex-col sm:gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
            <Icon className="size-5" aria-hidden />
          </span>
          <div>
            <p className="flex items-center gap-1 text-sm font-semibold">
              {title}
              {title === "Secure checkout" && <BadgeCheck className="size-4 text-primary" aria-hidden />}
            </p>
            <p className="text-xs text-muted-foreground">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
