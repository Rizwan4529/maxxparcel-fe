import { useState, type ComponentType, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  ChevronRight,
  DollarSign,
  Gavel,
  PackageOpen,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Truck,
  UserPlus,
  Wrench,
  Boxes,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ChangeText, ChartPanel, StackedBars, TrendChart, type Series } from "@/components/admin/analytics/Charts"
import { RangePicker } from "@/components/admin/analytics/RangePicker"
import { OrderStatusPill } from "@/components/admin/orders/OrderPills"
import { useDateRange } from "@/hooks/admin/use-date-range"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  OVERVIEW_KEY,
  PRODUCT_TYPES,
  TYPE_COLORS,
  TYPE_LABELS,
  axisCount,
  axisMoney,
  count,
  getOverview,
  money,
  periodLong,
  rangeText,
  toNumber,
  type Kpi,
  type Overview,
} from "@/lib/admin/analytics"
import type { OrderStatus } from "@/lib/admin/orders"
import { formatStore, storeToDate } from "@/lib/admin/store-time"
import { parseApiDate, timeAgo } from "@/lib/format"
import { G } from "@/lib/admin/guide-targets"
import { usePageSpeech } from "@/stores/page-speech"
import { cn } from "@/lib/utils"

type Metric = "revenue" | "orders" | "types"

const dateTime = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

/** Sales (/admin/dashboard): how the store is doing over a date range, and what needs doing now. */
export default function DashboardPage() {
  usePageMeta({ title: "Sales", noindex: true })
  const { preset, range, setPreset, setCustom } = useDateRange("30d")
  const query = useQuery({
    queryKey: [...OVERVIEW_KEY, range.from, range.to],
    queryFn: ({ signal }) => getOverview(range, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data

  const days = data?.range.days ?? 0
  const { revenue, orders, average_order: average } = data?.kpis ?? {}
  usePageSpeech(
    data
      ? [
          `For ${rangeText(data.range)}:`,
          ...(revenue ? [`You sold ${money(revenue.current)}${changeWords(revenue.change)}.`] : []),
          `You got ${count(orders!.current)} ${orders!.current === 1 ? "order" : "orders"}${revenue ? "" : changeWords(orders!.change)}.`,
          ...(average && orders!.current ? [`An order is ${money(average.current)} on average.`] : []),
          ...(data.top_products[0] ? [`Your best seller is ${data.top_products[0].title}.`] : []),
        ]
      : [],
  )
  const compared = days === 1 ? "vs the day before" : `vs previous ${days} days`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl">Sales</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data ? (
              <>
                How the store did {days === 1 ? "on" : "from"} <span className="font-medium text-foreground">{rangeText(data.range)}</span>, compared with the{" "}
                {days === 1 ? "day" : `${days} days`} before.
              </>
            ) : (
              "How the store is doing, and what needs your attention."
            )}
          </p>
        </div>
        <div data-guide={G.salesRange}>
          <RangePicker preset={preset} range={range} onPreset={setPreset} onCustom={setCustom} presets={["today", "7d", "30d"]} />
        </div>
      </div>

      {query.isError && !data ? (
        <div className="rounded-2xl border bg-card p-8 text-center shadow-soft">
          <p className="font-semibold">Your sales didn't load</p>
          <p className="mt-1 text-sm text-muted-foreground">{query.error instanceof Error ? query.error.message : "Please try again."}</p>
          <Button className="mt-4 rounded-btn" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <div className={cn("space-y-6 transition-opacity", query.isFetching && query.isPlaceholderData && "opacity-60")} aria-busy={query.isFetching}>
          {data.alerts && data.alerts.length > 0 && <Alerts alerts={data.alerts} />}
          <StatCards data={data} compared={compared} />

          <div className="grid gap-6 xl:grid-cols-3">
            <SalesChart data={data} className="xl:col-span-2" />
            <div className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
              {data.by_type && <TypeSplit data={data} />}
              <Attention data={data} />
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            {data.recent_orders && <RecentOrders data={data} className="xl:col-span-2" />}
            <TopSellers data={data} className={cn(!data.recent_orders && "xl:col-span-3")} />
          </div>

          {(data.live_auctions || data.low_stock) && (
            <div className="grid gap-6 lg:grid-cols-2">
              {data.live_auctions && <LiveAuctions auctions={data.live_auctions} />}
              {data.low_stock && <LowStock stock={data.low_stock} />}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[134px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Skeleton className="h-[420px] rounded-2xl xl:col-span-2" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    </div>
  )
}

/** ", 12 percent more than before", for the Listen button */
const changeWords = (change: number | null) => (change === null ? "" : Math.round(change) === 0 ? ", about the same as before" : `, ${Math.abs(Math.round(change))} percent ${change > 0 ? "more" : "less"} than before`)

/* Stat cards */

type Card = { label: string; value: string; kpi: Kpi<string | number>; Icon: ComponentType<{ className?: string }> }

function StatCards({ data, compared }: { data: Overview; compared: string }) {
  const k = data.kpis
  const cards: Card[] = []
  if (k.revenue) cards.push({ label: "Revenue", value: money(k.revenue.current), kpi: k.revenue, Icon: DollarSign })
  cards.push({ label: "Orders", value: count(k.orders.current), kpi: k.orders, Icon: ShoppingBag })
  if (k.average_order) cards.push({ label: "Average order", value: money(k.average_order.current), kpi: k.average_order, Icon: ReceiptText })
  if (k.profit) cards.push({ label: "Profit", value: money(k.profit.current), kpi: k.profit, Icon: BadgeDollarSign })
  if (cards.length < 4) cards.push({ label: "New customers", value: count(k.new_customers.current), kpi: k.new_customers, Icon: UserPlus })
  if (cards.length < 4) cards.push({ label: "Items sold", value: count(k.units.current), kpi: k.units, Icon: Boxes })

  return (
    <ul data-guide={G.salesCards} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.slice(0, 4).map(({ label, value, kpi, Icon }) => (
        <li key={label} className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <Icon className="size-[18px]" aria-hidden />
            </span>
          </div>
          <p className="mt-2 truncate font-price text-2xl sm:text-3xl">{value}</p>
          <ChangeText change={kpi.change} current={toNumber(kpi.current)} label={compared} />
        </li>
      ))}
    </ul>
  )
}

/* Sales over time */

function SalesChart({ data, className }: { data: Overview; className?: string }) {
  const hasMoney = Boolean(data.kpis.revenue)
  const [metric, setMetric] = useState<Metric>(hasMoney ? "revenue" : "orders")
  const shown: Metric = hasMoney ? metric : "orders"
  const bucket = data.range.bucket
  const typeSeries: Series[] = PRODUCT_TYPES.filter((t) => t !== "Digital" || data.series.some((r) => toNumber(r.Digital) > 0)).map((t) => ({
    key: t,
    label: TYPE_LABELS[t],
    color: TYPE_COLORS[t],
  }))
  const metrics: { key: Metric; label: string }[] = hasMoney
    ? [
        { key: "revenue", label: "Revenue" },
        { key: "orders", label: "Orders" },
        { key: "types", label: "By type" },
      ]
    : [{ key: "orders", label: "Orders" }]
  const totalRevenue = data.kpis.revenue?.current ?? "0"
  const per = bucket === "day" ? "per day" : bucket === "week" ? "per week" : "per month"

  const headline = shown === "orders" ? count(data.kpis.orders.current) : money(totalRevenue)
  const sub = shown === "orders" ? "Paid orders in total" : shown === "types" ? "Product sales, physical against services" : "Paid by customers in total"

  return (
    <ChartPanel
      className={className}
      fill
      guide={G.salesChart}
      title="Sales"
      headline={headline}
      sub={sub}
      controls={
        metrics.length > 1 && (
          <div role="radiogroup" aria-label="What to chart" className="flex rounded-btn bg-muted p-1">
            {metrics.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={shown === m.key}
                onClick={() => setMetric(m.key)}
                className={cn("h-8 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-3", shown === m.key && "bg-card text-foreground shadow-sm")}
              >
                {m.label}
              </button>
            ))}
          </div>
        )
      }
      legend={shown === "types" ? typeSeries : undefined}
      caption={shown === "types" ? `Product sales ${per} by type, ${rangeText(data.range)}` : `${shown === "orders" ? "Orders" : "Revenue"} ${per}, ${rangeText(data.range)}`}
      chart={
        shown === "types" ? (
          <StackedBars data={data.series} series={typeSeries} bucket={bucket} format={money} axisFormat={axisMoney} />
        ) : shown === "orders" ? (
          <TrendChart data={data.series} dataKey="orders" label="Orders" bucket={bucket} format={count} axisFormat={axisCount} />
        ) : (
          <TrendChart data={data.series} dataKey="revenue" label="Revenue" bucket={bucket} format={money} axisFormat={axisMoney} />
        )
      }
      rows={[...data.series].reverse()}
      columns={[
        { header: bucket === "day" ? "Date" : bucket === "week" ? "Week" : "Month", value: (r) => periodLong(r.period, bucket) },
        ...(hasMoney ? [{ header: "Revenue", value: (r: Overview["series"][number]) => money(r.revenue), align: "right" as const }] : []),
        { header: "Orders", value: (r) => count(r.orders), align: "right" as const },
        ...(hasMoney ? typeSeries.map((s) => ({ header: s.label, value: (r: Overview["series"][number]) => money(r[s.key as "Physical"]), align: "right" as const })) : []),
      ]}
    />
  )
}

/* Physical vs services */

function TypeSplit({ data }: { data: Overview }) {
  const rows = (data.by_type ?? []).filter((r) => r.type !== "Digital" || toNumber(r.sales) > 0 || r.units > 0)
  const total = rows.reduce((s, r) => s + toNumber(r.sales), 0)
  const share = (n: number) => (total ? Math.round((n / total) * 1000) / 10 : 0)
  return (
    <section aria-labelledby="split-title" className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <h2 id="split-title" className="text-lg">
        Physical vs services
      </h2>
      <p className="text-xs text-muted-foreground">Product sales by type, {money(total)} in all</p>
      {total > 0 ? (
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
          {rows
            .filter((r) => toNumber(r.sales) > 0)
            .map((r) => (
              <span key={r.type} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${share(toNumber(r.sales))}%`, background: TYPE_COLORS[r.type] }} />
            ))}
        </div>
      ) : (
        <div className="mt-4 h-3 rounded-full bg-muted" aria-hidden />
      )}
      <ul className="mt-4 divide-y">
        {rows.map((r) => (
          <li key={r.type} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className="inline-flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: TYPE_COLORS[r.type] }} aria-hidden />
              <span className="font-medium">{TYPE_LABELS[r.type]}</span>
              <span className="text-xs text-muted-foreground">
                {count(r.orders)} {r.orders === 1 ? "order" : "orders"}
              </span>
            </span>
            <span className="text-right">
              <span className="font-semibold tabular-nums">{money(r.sales)}</span>
              <span className="ml-2 inline-block w-12 text-xs text-muted-foreground tabular-nums">{share(toNumber(r.sales))}%</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* What needs doing */

function Attention({ data }: { data: Overview }) {
  const items: { label: string; value: number; to: string; Icon: ComponentType<{ className?: string }>; tone?: "warn" }[] = []
  if (data.to_ship !== undefined) items.push({ label: "Orders to ship", value: data.to_ship, to: "/admin/orders?status=Processing&contents=shippable", Icon: Truck })
  if (data.services_to_start !== undefined) items.push({ label: "Services to start", value: data.services_to_start, to: "/admin/orders?status=Processing&contents=services", Icon: Wrench })
  if (data.open_requests !== undefined) items.push({ label: "Returns & cancellations waiting", value: data.open_requests, to: "/admin/requests", Icon: RotateCcw })
  if (data.low_stock) {
    items.push({ label: `Low stock (${data.low_stock.threshold} or fewer left)`, value: data.low_stock.count - data.low_stock.out, to: "/admin/products?stock_level=low", Icon: PackageOpen })
    items.push({ label: "Out of stock", value: data.low_stock.out, to: "/admin/products?stock_level=out", Icon: PackageOpen, tone: "warn" })
  }
  if (data.live_auctions) {
    const bids = data.live_auctions.reduce((s, a) => s + a.bids, 0)
    items.push({ label: data.live_auctions.length ? `Bids in live auctions` : "Live auctions", value: data.live_auctions.length ? bids : 0, to: "/admin/live", Icon: Gavel })
  }
  if (!items.length) return null
  return (
    <section aria-labelledby="attention-title" className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <h2 id="attention-title" className="text-lg">
        Needs attention
      </h2>
      <p className="text-xs text-muted-foreground">Right now, whatever the date range</p>
      <ul className="mt-3 -mx-2">
        {items.map(({ label, value, to, Icon, tone }) => (
          <li key={label}>
            <Link to={to} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted focus-visible:bg-muted">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", value > 0 ? (tone === "warn" ? "bg-warning/12 text-warning-ink" : "bg-secondary text-primary") : "bg-muted text-muted-foreground")}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-sm">{label}</span>
              <span className={cn("font-price text-lg tabular-nums", value === 0 && "text-muted-foreground")}>{count(value)}</span>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* Recent orders */

function RecentOrders({ data, className }: { data: Overview; className?: string }) {
  const orders = data.recent_orders ?? []
  const withMoney = orders.some((o) => o.total_amount !== undefined)
  return (
    <section aria-labelledby="recent-orders" className={cn("min-w-0 rounded-2xl border bg-card shadow-soft", className)}>
      <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
        <h2 id="recent-orders" className="text-lg">
          Recent orders
        </h2>
        <Button variant="outline" className="h-9 rounded-btn" asChild>
          <Link to="/admin/orders">
            View all <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
      {orders.length === 0 ? (
        <Empty icon={<ShoppingBag />} text="No paid orders yet." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="border-y bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Order</th>
                <th scope="col" className="px-5 py-3 font-medium">Customer</th>
                <th scope="col" className="px-5 py-3 font-medium">Paid</th>
                <th scope="col" className="px-5 py-3 font-medium">Status</th>
                {withMoney && <th scope="col" className="px-5 py-3 text-right font-medium">Total</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-muted/40">
                  <td className="px-5 py-3.5">
                    <Link to={`/admin/orders/${o.id}`} className="font-semibold hover:text-primary">
                      {o.order_number}
                    </Link>
                    {o.type === "Auction" && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">Auction</span>}
                  </td>
                  <td className="max-w-[220px] px-5 py-3.5">
                    <p className="truncate">{o.customer.name || o.customer.email}</p>
                    {o.customer.name && <p className="truncate text-xs text-muted-foreground">{o.customer.email}</p>}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground">{dateTime.format(parseApiDate(o.paid_at))}</td>
                  <td className="px-5 py-3.5">
                    <OrderStatusPill status={o.status as OrderStatus} />
                  </td>
                  {withMoney && <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{money(o.total_amount)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/* Best sellers */

function TopSellers({ data, className }: { data: Overview; className?: string }) {
  const [tab, setTab] = useState<"products" | "categories">("products")
  const withMoney = data.top_products.some((p) => p.sales !== undefined) || data.top_categories.some((c) => c.sales !== undefined)
  const rows =
    tab === "products"
      ? data.top_products.map((p) => ({ key: `p${p.id}`, name: p.title, to: `/admin/products/${p.id}`, units: p.units, sales: p.sales, note: TYPE_LABELS[p.type] }))
      : data.top_categories.map((c) => ({ key: `c${c.id ?? 0}`, name: c.name, to: c.id ? `/admin/products?category=${c.id}` : "/admin/products", units: c.units, sales: c.sales, note: undefined }))
  const top = Math.max(1, ...rows.map((r) => (withMoney ? toNumber(r.sales) : r.units)))
  return (
    <section aria-labelledby="top-title" className={cn("min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="top-title" className="text-lg">
          Best sellers
        </h2>
        <div role="radiogroup" aria-label="Best sellers by" className="flex rounded-btn bg-muted p-1">
          {(["products", "categories"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={tab === key}
              onClick={() => setTab(key)}
              className={cn("h-8 rounded-md px-3 text-sm font-medium capitalize text-muted-foreground transition-colors hover:text-foreground", tab === key && "bg-card text-foreground shadow-sm")}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <Empty icon={<Boxes />} text="Nothing sold in this period." />
      ) : (
        <ol className="mt-4 space-y-3.5">
          {rows.map((r, i) => {
            const value = withMoney ? toNumber(r.sales) : r.units
            return (
              <li key={r.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <Link to={r.to} className="min-w-0 truncate font-medium hover:text-primary">
                    <span className="mr-2 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                    {r.name}
                  </Link>
                  <span className="shrink-0 font-semibold tabular-nums">{withMoney ? money(r.sales) : count(r.units)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-viz-1" style={{ width: `${Math.max(2, (value / top) * 100)}%` }} />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs text-muted-foreground">
                    {count(r.units)} sold{r.note ? ` · ${r.note}` : ""}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/* Live auctions */

function LiveAuctions({ auctions }: { auctions: NonNullable<Overview["live_auctions"]> }) {
  return (
    <section aria-labelledby="live-title" className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="live-title" className="text-lg">
          Live auctions
        </h2>
        <Button variant="outline" className="h-9 rounded-btn" asChild>
          <Link to="/admin/auctions">All auctions</Link>
        </Button>
      </div>
      {auctions.length === 0 ? (
        <Empty icon={<Gavel />} text="No auction is live right now." />
      ) : (
        <ul className="mt-3 divide-y">
          {auctions.map((a) => {
            const ends = a.end_date && a.end_time ? storeToDate(a.end_date, a.end_time) : null
            return (
              <li key={a.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to="/admin/live" className="font-semibold hover:text-primary">
                      <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-accent-ink align-middle" aria-hidden />
                      {a.title}
                    </Link>
                    {ends && <p className="text-xs text-muted-foreground">Ends {formatStore(ends)}</p>}
                  </div>
                  <Link to={`/admin/auctions/${a.id}`} className="shrink-0 text-xs font-semibold text-primary hover:underline">
                    Open
                  </Link>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Bids", a.bids],
                    ["Bidders", a.bidders],
                    ["Products with bids", `${a.lots_with_bids}/${a.lots}`],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-xl bg-muted/60 px-2 py-2">
                      <dt className="text-[11px] text-muted-foreground">{label}</dt>
                      <dd className="font-price text-lg tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/* Low stock */

function LowStock({ stock }: { stock: NonNullable<Overview["low_stock"]> }) {
  return (
    <section aria-labelledby="stock-title" className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="stock-title" className="text-lg">
            Running low
          </h2>
          <p className="text-xs text-muted-foreground">Products for sale with {stock.threshold} or fewer left</p>
        </div>
        {stock.count > stock.items.length && (
          <Button variant="outline" className="h-9 rounded-btn" asChild>
            <Link to="/admin/products?stock_level=low">See all</Link>
          </Button>
        )}
      </div>
      {stock.items.length === 0 ? (
        <Empty icon={<PackageOpen />} text="Every counted product is well stocked." />
      ) : (
        <ul className="mt-3 divide-y">
          {stock.items.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <Link to={`/admin/products/${p.id}`} className="min-w-0 truncate font-medium hover:text-primary">
                {p.title}
              </Link>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                  p.stock === 0 ? "bg-error/10 text-error" : "bg-warning/12 text-warning-ink",
                )}
              >
                {p.stock === 0 ? "Out of stock" : `${p.stock} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* System alerts (super admins) */

function Alerts({ alerts }: { alerts: NonNullable<Overview["alerts"]> }) {
  const [now] = useState(() => new Date())
  return (
    <section aria-labelledby="alerts-title" className="rounded-2xl border border-warning/40 bg-warning/8 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="alerts-title" className="inline-flex items-center gap-2 text-base">
          <AlertTriangle className="size-[18px] text-warning-ink" aria-hidden />
          System alerts in the last 30 days
        </h2>
        <Link to="/admin/activity?category=system" className="text-sm font-semibold text-primary hover:underline">
          See the activity log
        </Link>
      </div>
      <ul className="mt-3 space-y-2">
        {alerts.slice(0, 3).map((a) => (
          <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
            <span className="min-w-0">
              <span className="font-semibold">{a.title}</span>
              {a.message && <span className="text-muted-foreground"> · {a.message}</span>}
            </span>
            <time dateTime={a.created_at} className="text-xs text-muted-foreground">
              {timeAgo(parseApiDate(a.created_at), now)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Empty({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-xl bg-muted [&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      {text}
    </div>
  )
}
