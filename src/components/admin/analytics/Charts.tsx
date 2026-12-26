import { useId, useState, type ReactNode } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts"
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent"
import { LineChart as LineIcon, Table2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { periodLabel, periodLong, type Bucket } from "@/lib/admin/analytics"
import { cn } from "@/lib/utils"

export type Series = { key: string; label: string; color: string }
export type TableColumn<T> = { header: string; value: (row: T) => ReactNode; align?: "right" }

const tick = { fill: "var(--muted-foreground)", fontSize: 12 }

/** A card with a chart and the same numbers as a table (toggle), so nothing depends on colour or hover alone. */
export function ChartPanel<T>({
  title,
  headline,
  sub,
  controls,
  legend,
  chart,
  rows,
  columns,
  caption,
  className,
  height = "h-72",
  fill = false,
  guide,
}: {
  title: string
  headline?: ReactNode
  sub?: ReactNode
  controls?: ReactNode
  legend?: Series[]
  chart: ReactNode
  rows: T[]
  columns: TableColumn<T>[]
  caption: string
  className?: string
  height?: string
  /** Grow the chart to the card's height (when it sits next to a taller column) */
  fill?: boolean
  /** Name for the click-by-click guides */
  guide?: string
}) {
  const [view, setView] = useState<"chart" | "table">("chart")
  const id = useId()
  return (
    <section data-guide={guide} aria-labelledby={id} className={cn("flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-soft sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-lg">
            {title}
          </h2>
          {headline != null && <p className="mt-1 font-price text-2xl">{headline}</p>}
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          <Button
            variant="outline"
            size="icon-lg"
            className="size-10 rounded-btn"
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            aria-label={view === "chart" ? `Show ${title.toLowerCase()} as a table` : `Show ${title.toLowerCase()} as a chart`}
            aria-pressed={view === "table"}
          >
            {view === "chart" ? <Table2 /> : <LineIcon />}
          </Button>
        </div>
      </div>
      {view === "chart" ? (
        <>
          {legend && legend.length > 1 && <Legend series={legend} className="mt-4" />}
          <div className={cn("mt-4", fill ? "min-h-72 flex-1" : height)} role="img" aria-label={caption}>
            {chart}
          </div>
        </>
      ) : (
        <div className={cn("mt-4 overflow-auto rounded-xl border", height === "h-72" ? "max-h-72" : "max-h-80")}>
          <table className="w-full text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
              <tr>
                {columns.map((c) => (
                  <th key={c.header} scope="col" className={cn("px-4 py-2 font-medium whitespace-nowrap", c.align === "right" && "text-right")}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={c.header} className={cn("px-4 py-2 whitespace-nowrap", c.align === "right" && "text-right tabular-nums")}>
                      {c.value(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function Legend({ series, className }: { series: Series[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground", className)}>
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

function SeriesTooltip({
  active,
  payload,
  label,
  bucket,
  format,
  series,
  showTotal,
}: TooltipContentProps<ValueType, NameType> & { bucket: Bucket; format: (n: number) => string; series: Series[]; showTotal?: boolean }) {
  if (!active || !payload?.length) return null
  const values = new Map(payload.map((p) => [String(p.dataKey), Number(p.value)]))
  const shown = series.filter((s) => values.has(s.key))
  const total = shown.reduce((sum, s) => sum + (values.get(s.key) ?? 0), 0)
  return (
    <div className="min-w-40 rounded-xl border bg-popover px-3 py-2 text-sm shadow-lift">
      <p className="text-xs text-muted-foreground">{periodLong(String(label), bucket)}</p>
      <ul className="mt-1 space-y-0.5">
        {[...shown].reverse().map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.label}
            </span>
            <span className="font-semibold tabular-nums">{format(values.get(s.key) ?? 0)}</span>
          </li>
        ))}
      </ul>
      {showTotal && shown.length > 1 && (
        <p className="mt-1 flex justify-between gap-4 border-t pt-1 text-xs">
          <span className="text-muted-foreground">Total</span>
          <span className="font-semibold tabular-nums">{format(total)}</span>
        </p>
      )}
    </div>
  )
}

/** X axis ticks: about six labels whatever the number of buckets */
const tickInterval = (points: number) => Math.max(0, Math.ceil(points / 6) - 1)

/** One measure over time: an area (bars when there are only a couple of points). */
export function TrendChart({
  data,
  dataKey,
  label,
  color = "var(--viz-1)",
  bucket,
  format,
  axisFormat,
}: {
  data: Record<string, unknown>[]
  dataKey: string
  label: string
  color?: string
  bucket: Bucket
  format: (n: number) => string
  axisFormat: (n: number) => string
}) {
  const gradient = useId().replace(/:/g, "")
  const rows = data.map((r) => ({ ...r, [dataKey]: Number(r[dataKey] ?? 0) }))
  const series = [{ key: dataKey, label, color }]
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="period" tickLine={false} axisLine={false} interval={tickInterval(rows.length)} tick={tick} tickMargin={8} tickFormatter={(v: string) => periodLabel(v, bucket)} />
      <YAxis tickLine={false} axisLine={false} width={56} tick={tick} tickFormatter={axisFormat} allowDecimals={false} />
    </>
  )
  return (
    <ResponsiveContainer width="100%" height="100%">
      {rows.length < 3 ? (
        <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="30%">
          {common}
          <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(p: TooltipContentProps<ValueType, NameType>) => <SeriesTooltip {...p} bucket={bucket} format={format} series={series} />} />
          <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={56} />
        </BarChart>
      ) : (
        <AreaChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {common}
          <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }} content={(p: TooltipContentProps<ValueType, NameType>) => <SeriesTooltip {...p} bucket={bucket} format={format} series={series} />} />
          <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${gradient})`} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: color }} animationDuration={600} />
        </AreaChart>
      )}
    </ResponsiveContainer>
  )
}

/** Several series stacked per bucket (a 2px card-coloured gap between segments). */
export function StackedBars({
  data,
  series,
  bucket,
  format,
  axisFormat,
}: {
  data: Record<string, unknown>[]
  series: Series[]
  bucket: Bucket
  format: (n: number) => string
  axisFormat: (n: number) => string
}) {
  const rows = data.map((r) => ({ ...r, ...Object.fromEntries(series.map((s) => [s.key, Number(r[s.key] ?? 0)])) }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap={rows.length > 20 ? "18%" : "30%"}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="period" tickLine={false} axisLine={false} interval={tickInterval(rows.length)} tick={tick} tickMargin={8} tickFormatter={(v: string) => periodLabel(v, bucket)} />
        <YAxis tickLine={false} axisLine={false} width={56} tick={tick} tickFormatter={axisFormat} allowDecimals={false} />
        <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(p: TooltipContentProps<ValueType, NameType>) => <SeriesTooltip {...p} bucket={bucket} format={format} series={series} showTotal />} />
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={s.color} stroke="var(--card)" strokeWidth={series.length > 1 ? 2 : 0} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={48} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Two measures side by side per item, on one shared money axis (e.g. hammer price against starting bid). */
export function PairedBars({
  data,
  series,
  labelKey,
  format,
  axisFormat,
}: {
  data: Record<string, unknown>[]
  series: Series[]
  labelKey: string
  format: (n: number) => string
  axisFormat: (n: number) => string
}) {
  const rows = data.map((r) => ({ ...r, ...Object.fromEntries(series.map((s) => [s.key, Number(r[s.key] ?? 0)])) }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey={labelKey} tickLine={false} axisLine={false} tick={tick} tickMargin={8} interval={0} tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)} />
        <YAxis tickLine={false} axisLine={false} width={56} tick={tick} tickFormatter={axisFormat} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={({ active, payload, label }: TooltipContentProps<ValueType, NameType>) =>
            active && payload?.length ? (
              <div className="min-w-44 rounded-xl border bg-popover px-3 py-2 text-sm shadow-lift">
                <p className="text-xs text-muted-foreground">{String(label)}</p>
                <ul className="mt-1 space-y-0.5">
                  {series.map((s) => (
                    <li key={s.key} className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
                        {s.label}
                      </span>
                      <span className="font-semibold tabular-nums">{format(Number(payload.find((p) => p.dataKey === s.key)?.value ?? 0))}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null
          }
        />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Change against the previous period: "Up 12.5%" / "Down 3%" / "New" */
export function ChangeText({ change, current, label, invert = false }: { change: number | null; current: number; label: string; invert?: boolean }) {
  if (change === null) {
    return <p className="mt-1 text-xs text-muted-foreground">{current > 0 ? "Nothing in the previous period" : `No change ${label}`}</p>
  }
  const up = change >= 0
  const good = invert ? !up : up
  return (
    <p className={cn("mt-1 inline-flex flex-wrap items-center gap-1 text-xs font-semibold", change === 0 ? "text-muted-foreground" : good ? "text-success-ink" : "text-destructive")}>
      {change === 0 ? "No change" : `${up ? "Up" : "Down"} ${Math.abs(change).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`}
      <span className="font-normal text-muted-foreground">{label}</span>
    </p>
  )
}
