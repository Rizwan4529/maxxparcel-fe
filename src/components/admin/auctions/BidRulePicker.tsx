import { useId } from "react"
import { ChartNoAxesColumnIncreasing, Equal, Infinity as InfinityIcon } from "lucide-react"
import { inputClass } from "@/components/checkout/Fields"
import type { BidRule } from "@/lib/admin/auctions"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

/** The backend's increment chart (apps/bid/proxy.py BID_INCREMENTS): [current bid from, step] */
const CHART: [number, number][] = [
  [0, 5],
  [100, 10],
  [250, 25],
  [500, 50],
  [1000, 100],
  [2500, 250],
  [5000, 500],
  [10000, 1000],
]

const CHOICES: { value: BidRule; title: string; hint: string; Icon: typeof Equal }[] = [
  { value: "chart", title: "Standard steps (recommended)", hint: "Steps grow with the price, like an auction house.", Icon: ChartNoAxesColumnIncreasing },
  { value: "fixed", title: "Fixed steps", hint: "Every bid is the starting bid plus whole steps you choose.", Icon: Equal },
  { value: "free", title: "Any amount", hint: "Bidders can go $1 over the current bid.", Icon: InfinityIcon },
]

/** How bids go up in an auction: the chart (default), a fixed interval or no interval. */
export function BidRulePicker({
  rule,
  interval,
  onRule,
  onInterval,
  intervalError,
  disabled,
}: {
  rule: BidRule
  interval: string
  onRule: (rule: BidRule) => void
  onInterval: (value: string) => void
  intervalError?: string
  disabled?: boolean
}) {
  const intervalId = useId()
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="How bids go up" className="grid gap-2 sm:grid-cols-3">
        {CHOICES.map(({ value, title, hint, Icon }) => {
          const active = rule === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onRule(value)}
              className={cn(
                "flex flex-col gap-2 rounded-xl border bg-card p-3.5 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none disabled:opacity-60",
                active ? "border-primary bg-secondary/60 ring-1 ring-primary" : "hover:border-primary/40",
              )}
            >
              <span className={cn("grid size-8 place-items-center rounded-lg", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-xs leading-snug text-muted-foreground">{hint}</span>
            </button>
          )
        })}
      </div>

      {rule === "chart" && (
        <details className="overflow-hidden rounded-xl border">
          <summary className="cursor-pointer px-3.5 py-3 text-sm font-medium">See the steps</summary>
          <table className="w-full border-t text-sm">
            <caption className="sr-only">Standard bid steps</caption>
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-semibold">Current bid</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Next bid at least</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {CHART.map(([from, step], i) => {
                const to = CHART[i + 1]?.[0]
                return (
                  <tr key={from}>
                    <td className="px-3 py-1.5">{to ? `${formatPrice(from)} to ${formatPrice(to - 1)}` : `${formatPrice(from)} and up`}</td>
                    <td className="px-3 py-1.5 text-right font-medium">+{formatPrice(step)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </details>
      )}

      {rule === "fixed" && (
        <div className="space-y-1.5 sm:max-w-xs">
          <label htmlFor={intervalId} className="text-sm font-medium text-foreground/85">
            Step
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">$</span>
            <input
              id={intervalId}
              inputMode="numeric"
              value={interval}
              disabled={disabled}
              onChange={(e) => onInterval(e.target.value.replace(/\D/g, ""))}
              aria-invalid={!!intervalError}
              aria-describedby={`${intervalId}-hint`}
              className={cn(inputClass, "pl-7 tabular-nums")}
              placeholder="5"
            />
          </div>
          <p id={`${intervalId}-hint`} className={cn("text-[0.8rem]", intervalError ? "text-destructive" : "text-muted-foreground")}>
            {intervalError ?? (Number(interval) > 0 ? `Starting at $50, bids go $50, $${50 + Number(interval)}, $${50 + 2 * Number(interval)}…` : "Whole dollars")}
          </p>
        </div>
      )}
    </div>
  )
}
