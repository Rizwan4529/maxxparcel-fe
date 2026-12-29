import { useState } from "react"
import { CalendarRange } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RANGE_PRESETS, rangeText, storeToday, type DateRange, type RangePreset } from "@/lib/admin/analytics"
import { cn } from "@/lib/utils"

const dateInput = "h-10 w-full min-w-0 rounded-xl border bg-card px-3 text-sm tabular-nums"

/** Today / 7 / 30 / 90 days as one segmented control, plus a custom range in a popover. */
export function RangePicker({
  preset,
  range,
  onPreset,
  onCustom,
  presets = ["today", "7d", "30d", "90d"],
}: {
  preset: RangePreset
  range: DateRange
  onPreset: (preset: Exclude<RangePreset, "custom">) => void
  onCustom: (range: DateRange) => void
  presets?: Exclude<RangePreset, "custom">[]
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange>(range)
  const today = storeToday()
  const invalid = !draft.from || !draft.to || draft.from > draft.to

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="Date range" className="flex rounded-btn bg-muted p-1">
        {RANGE_PRESETS.filter((p) => presets.includes(p.key)).map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={preset === p.key}
            onClick={() => onPreset(p.key)}
            className={cn(
              "h-8 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:px-3",
              preset === p.key && "bg-card text-foreground shadow-sm",
            )}
          >
            <span className="sm:hidden">{p.short}</span>
            <span className="hidden sm:inline">{p.label}</span>
          </button>
        ))}
      </div>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(range)
          setOpen(next)
        }}
      >
        <PopoverTrigger asChild>
          <Button variant={preset === "custom" ? "default" : "outline"} className="h-10 rounded-btn" aria-label="Pick dates">
            <CalendarRange aria-hidden />
            {preset === "custom" ? rangeText({ date_from: range.from, date_to: range.to }) : "Custom"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (invalid) return
              onCustom(draft)
              setOpen(false)
            }}
          >
            <p className="text-sm font-semibold">Custom range</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Days count in store time (Eastern).</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-muted-foreground">
                From
                <input type="date" value={draft.from} max={draft.to || today} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} className={cn(dateInput, "mt-1 text-foreground")} />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                To
                <input type="date" value={draft.to} min={draft.from || undefined} max={today} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} className={cn(dateInput, "mt-1 text-foreground")} />
              </label>
            </div>
            {invalid && draft.from && draft.to && <p className="mt-2 text-xs text-destructive">The start date must be on or before the end date.</p>}
            <div className="mt-4 flex justify-end gap-2 max-sm:action-row-end">
              <Button type="button" variant="ghost" className="h-9 rounded-btn" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 rounded-btn" disabled={invalid}>
                Apply
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
}
