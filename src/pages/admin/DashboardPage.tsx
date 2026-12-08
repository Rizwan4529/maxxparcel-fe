import { useState } from "react"
import { Link } from "react-router-dom"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts"
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent"
import { ArrowDownRight, ArrowUpRight, DollarSign, Eye, ReceiptText, ShoppingBag, Table2, LineChart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { customerName, salesLast30, salesPrev30, summarize, type DayStat } from "@/data/admin"
import { useAdminOrders } from "@/hooks/use-admin-orders"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type Metric = "revenue" | "orders" | "visitors"

const METRICS: { key: Metric; label: string; format: (n: number) => string }[] = [
  { key: "revenue", label: "Revenue", format: (n) => formatPrice(Math.round(n)) },
  { key: "orders", label: "Orders", format: (n) => formatCount(n) },
  { key: "visitors", label: "Visitors", format: (n) => formatCount(n) },
]

const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export default function DashboardPage() {
  const now = summarize(salesLast30)
  const prev = summarize(salesPrev30)
  const orders = useAdminOrders()

  const stats = [
    { label: "Revenue", value: formatPrice(Math.round(now.revenue)), change: now.revenue / prev.revenue - 1, Icon: DollarSign },
    { label: "Orders", value: formatCount(now.orders), change: now.orders / prev.orders - 1, Icon: ShoppingBag },
    { label: "Average order value", value: formatPrice(Math.round(now.aov)), change: now.aov / prev.aov - 1, Icon: ReceiptText },
    { label: "Visitors", value: formatCount(now.visitors), change: now.visitors / prev.visitors - 1, Icon: Eye },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl">Good to see you</h1>
        <p className="mt-1 text-sm text-muted-foreground">Here's how the store did over the last 30 days, compared with the 30 days before.</p>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, change, Icon }) => {
          const up = change >= 0
          return (
            <li key={label} className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <span className="grid size-9 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
              </div>
              <p className="mt-2 font-price text-2xl sm:text-3xl">{value}</p>
              <p className={cn("mt-1 inline-flex items-center gap-1 text-xs font-semibold", up ? "text-success-ink" : "text-destructive")}>
                {up ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                {up ? "Up" : "Down"} {Math.abs(change * 100).toFixed(1)}%
                <span className="font-normal text-muted-foreground">vs previous 30 days</span>
              </p>
            </li>
          )
        })}
      </ul>

      <SalesChart data={salesLast30} />

      <section aria-labelledby="recent-orders" className="rounded-2xl border bg-card shadow-soft">
        <div className="flex items-center justify-between gap-3 p-5">
          <h2 id="recent-orders" className="text-lg">
            Recent orders
          </h2>
          <Button variant="outline" className="h-9 rounded-btn" asChild>
            <Link to="/admin/orders">View all</Link>
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-y bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Order</th>
                <th scope="col" className="px-5 py-3 font-medium">Customer</th>
                <th scope="col" className="px-5 py-3 font-medium">Date</th>
                <th scope="col" className="px-5 py-3 font-medium">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.slice(0, 6).map((o) => (
                <tr key={o.id} className="hover:bg-muted/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link to={`/admin/orders?order=${o.id}`} className="hover:text-primary">
                      {o.number}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5">{customerName(o.email)}</td>
                  <td className="px-5 py-3.5 text-muted-foreground">{dateTime.format(new Date(o.createdAt))}</td>
                  <td className="px-5 py-3.5">
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{formatPrice(o.totals.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function SalesChart({ data }: { data: DayStat[] }) {
  const [metric, setMetric] = useState<Metric>("revenue")
  const [view, setView] = useState<"chart" | "table">("chart")
  const meta = METRICS.find((m) => m.key === metric)!
  const total = data.reduce((s, d) => s + d[metric], 0)

  return (
    <section aria-labelledby="sales-title" className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="sales-title" className="text-lg">
            Sales, last 30 days
          </h2>
          <p className="mt-1 font-price text-2xl">{meta.format(total)}</p>
          <p className="text-xs text-muted-foreground">{meta.label} in total</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Metric" className="flex rounded-btn bg-muted p-1">
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={metric === m.key}
                onClick={() => setMetric(m.key)}
                className={cn(
                  "h-8 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors",
                  metric === m.key && "bg-card text-foreground shadow-sm",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon-lg"
            className="size-10 rounded-btn"
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            aria-label={view === "chart" ? "Show data as a table" : "Show chart"}
          >
            {view === "chart" ? <Table2 /> : <LineChart />}
          </Button>
        </div>
      </div>

      {view === "chart" ? (
        <div className="mt-6 h-72" role="img" aria-label={`${meta.label} per day over the last 30 days, ${meta.format(total)} in total`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval={6}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                tickMargin={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={52}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                tickFormatter={(v: number) => (metric === "revenue" ? compactUsd.format(v) : compact.format(v))}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
                content={(props: TooltipContentProps<ValueType, NameType>) => <ChartTooltip {...props} format={meta.format} metricLabel={meta.label} />}
              />
              <Area
                type="monotone"
                dataKey={metric}
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#salesFill)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: "var(--chart-1)" }}
                animationDuration={600}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-6 max-h-72 overflow-y-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">{meta.label} per day</caption>
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Date</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">{meta.label}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...data].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="px-4 py-2">{d.label}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{meta.format(d[metric])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function ChartTooltip({
  active,
  payload,
  format,
  metricLabel,
}: TooltipContentProps<ValueType, NameType> & { format: (n: number) => string; metricLabel: string }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload as DayStat
  return (
    <div className="rounded-xl border bg-popover px-3 py-2 text-sm shadow-lift">
      <p className="text-xs text-muted-foreground">{point.label}</p>
      <p className="flex items-center gap-2 font-semibold">
        <span className="size-2 rounded-full bg-chart-1" aria-hidden />
        {format(Number(payload[0].value))}
      </p>
      <p className="text-xs text-muted-foreground">{metricLabel}</p>
    </div>
  )
}
