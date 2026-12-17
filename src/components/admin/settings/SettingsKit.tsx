import { useEffect, useId, type ReactNode } from "react"
import { Loader2, Lock, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** One group of settings: icon, title, a line on what it does, then the fields. */
export function SettingsCard({
  icon,
  title,
  description,
  action,
  children,
  className,
}: {
  icon: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn("min-w-0 rounded-2xl border bg-card", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary [&_svg]:size-4.5" aria-hidden>
            {icon}
          </span>
          <div className="min-w-0">
            <h2 id={id} className="text-base font-semibold">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  )
}

/**
 * Sticks to the bottom of the screen while a tab has unsaved edits; also asks before the tab is closed.
 */
export function SaveBar({ dirty, saving, onSave, onDiscard, label = "Save changes", disabled, className }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void; label?: string; disabled?: boolean; className?: string }) {
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  return (
    <div
      aria-hidden={!dirty}
      className={cn(
        "sticky bottom-3 z-20 transition-[opacity,translate] duration-200 sm:bottom-5",
        dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-card/95 px-4 py-3 shadow-lift backdrop-blur sm:px-5" role="status">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="size-2 rounded-full bg-warning" aria-hidden />
          Unsaved changes
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onDiscard} disabled={saving || !dirty} tabIndex={dirty ? 0 : -1}>
            Discard
          </Button>
          <Button onClick={onSave} disabled={saving || !dirty || disabled} tabIndex={dirty ? 0 : -1}>
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {label}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** "Server default: $5.99" under a field that may be left empty, with a way back to it. */
export function DefaultNote({ text, using, onReset, disabled }: { text: string; using: boolean; onReset: () => void; disabled?: boolean }) {
  if (using) return <span>Using the server default ({text})</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      Server default {text}
      {!disabled && (
        <button type="button" onClick={onReset} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
          <RotateCcw className="size-3" aria-hidden />
          Use it
        </button>
      )}
    </span>
  )
}

/** A fixed value shown like a field, with why it can't change. */
export function LockedField({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground/85">{label}</p>
      <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/40 px-3.5 text-[0.95rem]">
        <span className="truncate">{value}</span>
        <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p className="text-[0.8rem] text-muted-foreground">{hint}</p>
    </div>
  )
}

/** Big radio choices (who pays, spin mode...). */
export function ChoiceCards<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  columns = 2,
}: {
  label: string
  value: T
  options: { value: T; label: string; hint?: string; icon?: ReactNode }[]
  onChange: (value: T) => void
  disabled?: boolean
  columns?: 2 | 3
}) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-foreground/85">{label}</legend>
      <div className={cn("grid gap-2.5", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {options.map((option) => {
          const checked = option.value === value
          return (
            <label
              key={option.value}
              className={cn(
                "relative flex cursor-pointer gap-3 rounded-xl border bg-card p-3.5 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                checked ? "border-primary bg-primary/[0.04] dark:bg-primary/10" : "hover:border-foreground/20",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input type="radio" name={name} value={option.value} checked={checked} onChange={() => onChange(option.value)} disabled={disabled} className="sr-only" />
              <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", checked ? "border-primary" : "border-input")} aria-hidden>
                <span className={cn("size-2 rounded-full bg-primary transition-transform", checked ? "scale-100" : "scale-0")} />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {option.icon}
                  {option.label}
                </span>
                {option.hint && <span className="mt-0.5 block text-[0.8rem] leading-snug text-muted-foreground">{option.hint}</span>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A label + switch row, with a line on what it changes. */
export function SwitchRow({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-[0.8rem] text-pretty text-muted-foreground">{hint}</p>}
      </div>
      <div className="pt-0.5">{children}</div>
    </div>
  )
}

export function TabLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-60 place-items-center rounded-2xl border bg-card">
      <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label={label} />
    </div>
  )
}
