import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
import { FileSpreadsheet, Gavel, Loader2, Mail, TicketPercent } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ChartPanel, PairedBars, StackedBars, TrendChart, type Series } from "@/components/admin/analytics/Charts"
import { RangePicker } from "@/components/admin/analytics/RangePicker"
import { useDateRange } from "@/hooks/admin/use-date-range"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  INSIGHTS_KEY,
  OTHER_COLOR,
  PRODUCT_TYPES,
  SERIES_COLORS,
  TYPE_COLORS,
  TYPE_LABELS,
  axisCount,
  axisMoney,
  count,
  getInsights,
  money,
  periodLong,
  rangeText,
  toNumber,
  type Insights,
} from "@/lib/admin/analytics"
import { exportWorkbook } from "@/lib/admin/table"
import { cn } from "@/lib/utils"

const endFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const pct = (n: number | null | undefined) => (n === null || n === undefined ? "–" : `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`)
const ratio = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n.toLocaleString("en-US", { maximumFractionDigits: 1 }))
const dayDateText = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return endFmt.format(new Date(y, m - 1, d))
}

/** Analytics: sales by type and category, auction results, discount codes and newsletter growth over a date range. */
export default function AnalyticsPage() {
  usePageMeta({ title: "Analytics", noindex: true })
  const { preset, range, setPreset, setCustom } = useDateRange("30d")
  const query = useQuery({
    queryKey: [...INSIGHTS_KEY, range.from, range.to],
    queryFn: ({ signal }) => getInsights(range, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data
  const [exporting, setExporting] = useState(false)

  const exportAll = async () => {
    if (!data) return
    setExporting(true)
    try {
      await exportWorkbook(`maxxparcel-analytics-${data.range.date_from}-to-${data.range.date_to}`, workbook(data))
    } catch {
      toast.error("The spreadsheet couldn't be made, please try again")
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Analytics"
        description={data ? <>Sales, auctions, discount codes and the newsletter for <span className="font-medium text-foreground">{rangeText(data.range)}</span>.</> : "Sales, auctions, discount codes and the newsletter over any date range."}
        actions={
          <>
            <RangePicker preset={preset} range={range} onPreset={setPreset} onCustom={setCustom} presets={["7d", "30d", "90d"]} />
            <Button variant="outline" className="h-10 rounded-btn" onClick={exportAll} disabled={!data || exporting}>
              {exporting ? <Loader2 className="animate-spin" aria-hidden /> : <FileSpreadsheet aria-hidden />}
              Export to Excel
            </Button>
          </>
        }
      />

      {query.isError && !data ? (
        <div className="rounded-2xl border bg-card p-8 text-center shadow-soft">
          <p className="font-semibold">Analytics didn't load</p>
          <p className="mt-1 text-sm text-muted-foreground">{query.error instanceof Error ? query.error.message : "Please try again."}</p>
          <Button className="mt-4 rounded-btn" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className="grid gap-6 xl:grid-cols-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[400px] rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className={cn("space-y-6 transition-opacity", query.isFetching && query.isPlaceholderData && "opacity-60")} aria-busy={query.isFetching}>
          <div className="grid gap-6 xl:grid-cols-2">
            <SalesByType data={data} />
            <SalesByCategory data={data} />
          </div>
          <AuctionResults data={data} />
          <div className="grid gap-6 xl:grid-cols-2">
            <Promos data={data} />
            <Newsletter data={data} />
          </div>
        </div>
      )}
    </>
  )
}

/* Sales */

function SalesByType({ data }: { data: Insights }) {
  const rows = data.sales.by_type
  const bucket = data.range.bucket
  const series: Series[] = PRODUCT_TYPES.filter((t) => t !== "Digital" || rows.some((r) => toNumber(r.Digital) > 0)).map((t) => ({ key: t, label: TYPE_LABELS[t], color: TYPE_COLORS[t] }))
  const total = rows.reduce((s, r) => s + series.reduce((x, k) => x + toNumber(r[k.key as "Physical"]), 0), 0)
  return (
    <ChartPanel
      title="Sales by type"
      headline={money(total)}
      sub="Product sales on paid orders"
      legend={series}
      caption={`Product sales by type, ${rangeText(data.range)}`}
      chart={<StackedBars data={rows} series={series} bucket={bucket} format={money} axisFormat={axisMoney} />}
      rows={[...rows].reverse()}
      columns={[
        { header: "Period", value: (r) => periodLong(r.period, bucket) },
        ...series.map((s) => ({ header: s.label, value: (r: (typeof rows)[number]) => money(r[s.key as "Physical"]), align: "right" as const })),
        { header: "Orders", value: (r) => count(r.orders), align: "right" },
      ]}
    />
  )
}

function SalesByCategory({ data }: { data: Insights }) {
  const bucket = data.range.bucket
  const cats = data.sales.categories
  let colour = 0
  const series: Series[] = cats.map((c) => ({ key: c.key, label: c.name, color: c.key === "other" ? OTHER_COLOR : SERIES_COLORS[colour++ % SERIES_COLORS.length] }))
  const total = cats.reduce((s, c) => s + toNumber(c.sales), 0)
  return (
    <ChartPanel
      title="Sales by category"
      headline={money(total)}
      sub={cats.length ? "The five biggest categories, the rest as Other" : "No sales in this period"}
      legend={series}
      caption={`Product sales by category, ${rangeText(data.range)}`}
      chart={series.length ? <StackedBars data={data.sales.series} series={series} bucket={bucket} format={money} axisFormat={axisMoney} /> : <NoData text="Nothing sold in this period." />}
      rows={cats}
      columns={[
        { header: "Category", value: (c) => c.name },
        { header: "Items sold", value: (c) => count(c.units), align: "right" },
        { header: "Sales", value: (c) => money(c.sales), align: "right" },
        { header: "Share", value: (c) => pct(total ? Math.round((toNumber(c.sales) / total) * 1000) / 10 : 0), align: "right" },
      ]}
    />
  )
}

/* Auctions */

function AuctionResults({ data }: { data: Insights }) {
  const { totals, rows } = data.auctions
  const hammer = toNumber(totals.average_hammer)
  const start = toNumber(totals.average_start)
  const lift = totals.average_hammer && start ? Math.round(((hammer - start) / start) * 1000) / 10 : null
  const series: Series[] = [
    { key: "average_hammer", label: "Average winning bid", color: "var(--viz-1)" },
    { key: "average_start", label: "Average starting bid", color: "var(--viz-2)" },
  ]
  const charted = [...rows].reverse().filter((r) => r.sold > 0)
  return (
    <section aria-labelledby="auction-results" className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="auction-results" className="text-lg">
            Auction results
          </h2>
          <p className="text-xs text-muted-foreground">
            {totals.auctions ? `${count(totals.auctions)} ${totals.auctions === 1 ? "auction" : "auctions"} ended in this period` : "Auctions that ended in this period"}
          </p>
        </div>
        <Button variant="outline" className="h-9 rounded-btn" asChild>
          <Link to="/admin/auctions">All auctions</Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <NoData icon={<Gavel />} text="No auction ended in this period." className="py-12" />
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Sell-through" value={pct(totals.sell_through)} note={`${count(totals.sold)} of ${count(totals.lots)} lots sold`} />
            <Tile label="Average winning bid" value={totals.average_hammer ? money(totals.average_hammer) : "–"} note={totals.average_start ? `Starting bids averaged ${money(totals.average_start)}` : "No lot sold"} />
            <Tile
              label="Above the starting bid"
              value={lift === null ? "–" : `${lift > 0 ? "+" : ""}${pct(lift)}`}
              note="Winning bid against opening price, products sold"
              tone={lift === null ? undefined : lift >= 0 ? "good" : "bad"}
            />
            <Tile label="Bidders per product" value={ratio(totals.bidders_per_lot)} note="Different people bidding, on average" />
          </dl>

          {charted.length > 0 && (
            <ChartPanel
              className="mt-5 border-0 p-0 shadow-none sm:p-0"
              title="Winning bid against starting bid"
              sub="Averages for the products that sold, per auction"
              legend={series}
              height="h-64"
              caption="Average winning bid and average starting bid per auction"
              chart={<PairedBars data={charted} series={series} labelKey="title" format={money} axisFormat={axisMoney} />}
              rows={charted}
              columns={[
                { header: "Auction", value: (r) => r.title },
                { header: "Average winning bid", value: (r) => money(r.average_hammer), align: "right" },
                { header: "Average start", value: (r) => money(r.average_start), align: "right" },
              ]}
            />
          )}

          <div className="mt-5 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[760px] text-sm">
              <caption className="sr-only">Auctions that ended in this period</caption>
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Auction</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Ended</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Sell-through</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Winning bids total</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Bids</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Bidders / product</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <Link to={`/admin/auctions/${r.id}/results`} className="font-semibold hover:text-primary">
                        {r.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{dayDateText(r.end_date)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <div className="h-full rounded-full bg-viz-1" style={{ width: `${r.sell_through ?? 0}%` }} />
                        </div>
                        <span className="tabular-nums">
                          {pct(r.sell_through)} <span className="text-xs text-muted-foreground">({r.sold}/{r.lots})</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{money(r.hammer_total)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{count(r.bids)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{ratio(r.bidders_per_lot)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3 sm:p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 font-price text-xl sm:text-2xl", tone === "good" && "text-success-ink", tone === "bad" && "text-destructive")}>{value}</dd>
      <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>
    </div>
  )
}

/* Discount codes */

function Promos({ data }: { data: Insights }) {
  const promos = data.promos
  const discount = promos.reduce((s, p) => s + toNumber(p.discount), 0)
  return (
    <section aria-labelledby="promo-usage" className="min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="promo-usage" className="text-lg">
            Discount codes
          </h2>
          <p className="mt-1 font-price text-2xl">{money(discount)}</p>
          <p className="text-xs text-muted-foreground">Discount given on {count(promos.reduce((s, p) => s + p.orders, 0))} paid orders</p>
        </div>
        <Button variant="outline" className="h-9 rounded-btn" asChild>
          <Link to="/admin/promo-codes">Manage codes</Link>
        </Button>
      </div>
      {promos.length === 0 ? (
        <NoData icon={<TicketPercent />} text="No discount code was used on a paid order in this period." className="py-12" />
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[480px] text-sm">
            <caption className="sr-only">Discount codes used in this period</caption>
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Code</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Orders</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Discount</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Order totals</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {promos.map((p) => (
                <tr key={p.code}>
                  <td className="px-4 py-3">
                    <span className="font-mono text-[13px] font-semibold">{p.code}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {p.percent !== null ? `${p.percent}% off` : "Removed code"}
                      {p.max_uses ? ` · ${count(p.used_count)}/${count(p.max_uses)} used` : ""}
                      {p.id && !p.is_active ? " · Off" : ""}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{count(p.orders)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{money(p.discount)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{money(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/* Newsletter */

function Newsletter({ data }: { data: Insights }) {
  const { totals, series } = data.newsletter
  const bucket = data.range.bucket
  return (
    <ChartPanel
      title="Newsletter growth"
      headline={count(totals.confirmed_now)}
      sub={
        <>
          Confirmed subscribers now · <span className="text-success-ink">+{count(totals.joined)} joined</span> ·{" "}
          <span className={totals.left ? "text-destructive" : undefined}>{count(totals.left)} left</span> in this period
        </>
      }
      caption={`Confirmed newsletter subscribers over time, ${rangeText(data.range)}`}
      chart={
        totals.confirmed_now || totals.joined || totals.left ? (
          <TrendChart data={series} dataKey="total" label="Confirmed subscribers" color="var(--viz-2)" bucket={bucket} format={count} axisFormat={axisCount} />
        ) : (
          <NoData icon={<Mail />} text="No one has subscribed yet." />
        )
      }
      rows={[...series].reverse()}
      columns={[
        { header: "Period", value: (r) => periodLong(r.period, bucket) },
        { header: "Joined", value: (r) => count(r.joined), align: "right" },
        { header: "Left", value: (r) => count(r.left), align: "right" },
        { header: "Subscribers", value: (r) => count(r.total), align: "right" },
      ]}
    />
  )
}

function NoData({ icon, text, className }: { icon?: ReactNode; text: string; className?: string }) {
  return (
    <div className={cn("flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground", className)}>
      {icon && (
        <span className="grid size-10 place-items-center rounded-xl bg-muted [&_svg]:size-5" aria-hidden>
          {icon}
        </span>
      )}
      {text}
    </div>
  )
}

/* Excel: one sheet per chart, numbers as numbers */

function workbook(data: Insights) {
  const bucket = data.range.bucket
  const n = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v))
  return [
    {
      name: "Sales by type",
      columns: ["Period", ...PRODUCT_TYPES.map((t) => TYPE_LABELS[t]), "Revenue", "Orders"],
      rows: data.sales.by_type.map((r) => [periodLong(r.period, bucket), ...PRODUCT_TYPES.map((t) => n(r[t])), n(r.revenue), r.orders]),
    },
    {
      name: "Sales by category",
      columns: ["Period", ...data.sales.categories.map((c) => c.name)],
      rows: data.sales.series.map((r) => [periodLong(r.period, bucket), ...data.sales.categories.map((c) => n(r[c.key]))]),
    },
    {
      name: "Auctions",
      columns: ["Auction", "Ended", "Products", "Sold", "Sell-through %", "Average winning bid", "Average starting bid", "Winning bids total", "Bids", "Bidders per product"],
      rows: data.auctions.rows.map((r) => [r.title, r.end_date, r.lots, r.sold, r.sell_through, n(r.average_hammer), n(r.average_start), n(r.hammer_total), r.bids, r.bidders_per_lot]),
    },
    {
      name: "Discount codes",
      columns: ["Code", "Percent off", "Orders", "Discount", "Order totals", "Times used (all time)", "Use limit"],
      rows: data.promos.map((p) => [p.code, p.percent, p.orders, n(p.discount), n(p.revenue), p.used_count, p.max_uses]),
    },
    {
      name: "Newsletter",
      columns: ["Period", "Joined", "Left", "Confirmed subscribers"],
      rows: data.newsletter.series.map((r) => [periodLong(r.period, bucket), r.joined, r.left, r.total]),
    },
  ]
}
