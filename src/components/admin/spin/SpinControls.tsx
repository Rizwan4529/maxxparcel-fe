import { useId, type ReactNode } from "react"
import { RotateCcw, RotateCw, Shuffle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { DEFAULT_LOOK } from "@/lib/coin-spin"
import { SPIN_LOOK, SPIN_MOTIONS } from "@/lib/admin/settings"
import { cn } from "@/lib/utils"

/** A labelled slider with its value beside the label. */
export function SpinSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  hint,
  disabled,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format?: (n: number) => string
  hint?: string
  disabled?: boolean
  onChange: (value: number) => void
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-foreground/85">{label}</span>
        <span className="font-price text-[0.8rem] text-muted-foreground tabular-nums">{format ? format(value) : value}</span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} disabled={disabled} onValueChange={([next]) => onChange(Number(next.toFixed(3)))} thumbLabels={[label]} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** One choice out of a few, side by side. */
export function SpinChoice<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; icon?: ReactNode }[]
  disabled?: boolean
  onChange: (value: T) => void
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-sm font-medium text-foreground/85" id={id}>
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="flex w-full max-w-sm rounded-lg border bg-muted/50 p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none",
              option.value === value ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon}
            <span className="truncate">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

const MOTION_KEYS = ["speed", "thickness"]

/** How a coin looks and moves: light, colours, sparkles, speed and direction. `onChange` gets only the changed keys. */
export function SpinLookControls({ value, disabled, onChange }: { value: Record<string, unknown>; disabled?: boolean; onChange: (patch: Record<string, unknown>) => void }) {
  const number = (key: string, fallback: number) => (typeof value[key] === "number" ? (value[key] as number) : fallback)
  const sliders = (keys: (key: string) => boolean) =>
    SPIN_LOOK.filter((item) => keys(item.key)).map((item) => (
      <SpinSlider
        key={item.key}
        label={item.label}
        value={number(item.key, item.fallback)}
        min={item.min}
        max={item.max}
        step={item.step}
        format={item.format}
        disabled={disabled}
        onChange={(next) => onChange({ [item.key]: next })}
      />
    ))
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h4 className="font-heading text-sm font-bold">Look and light</h4>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{sliders((key) => !MOTION_KEYS.includes(key))}</div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange({ sparkles: number("sparkles", 0) || 6, sparkle_seed: Math.floor(Math.random() * 2147483646) + 1 })}>
            <Shuffle data-icon="inline-start" /> Shuffle sparkles
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange(Object.fromEntries(SPIN_LOOK.filter((item) => !MOTION_KEYS.includes(item.key)).map((item) => [item.key, item.fallback])))}
          >
            <RotateCcw data-icon="inline-start" /> Reset look
          </Button>
        </div>
      </div>
      <div className="space-y-4">
        <h4 className="font-heading text-sm font-bold">Motion</h4>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {sliders((key) => MOTION_KEYS.includes(key))}
          <SpinChoice label="Movement" value={typeof value.motion === "string" ? value.motion : DEFAULT_LOOK.motion} options={SPIN_MOTIONS} disabled={disabled} onChange={(motion) => onChange({ motion })} />
          <SpinChoice
            label="Direction"
            value={number("direction", 1) === -1 ? -1 : 1}
            options={[
              { value: 1, label: "Left", icon: <RotateCcw className="size-3.5" aria-hidden /> },
              { value: -1, label: "Right", icon: <RotateCw className="size-3.5" aria-hidden /> },
            ]}
            disabled={disabled}
            onChange={(direction) => onChange({ direction })}
          />
        </div>
      </div>
    </div>
  )
}
