import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

/** Stripe Payment Element-like input styling, in brand colours. */
export const inputClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3.5 text-[0.95rem] shadow-[0_1px_1px_rgb(0_0_0/0.03),0_3px_6px_rgb(0_0_0/0.02)] transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive aria-invalid:ring-destructive/12 aria-invalid:focus:ring-4"

type FieldShellProps = {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  className?: string
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}

/** Label, control and inline error, wired together for screen readers. */
export function FieldShell({ label, error, hint, optional, className, children }: FieldShellProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
      </label>
      {children({ id, describedBy, invalid: !!error })}
      {error ? (
        <p id={errorId} className="text-[0.8rem] text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[0.8rem] text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  wrapperClassName?: string
  /** Element shown inside the input on the right (e.g. card brand) */
  adornment?: ReactNode
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, optional, wrapperClassName, adornment, className, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} optional={optional} className={wrapperClassName}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <input
            ref={ref}
            id={id}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={cn(inputClass, adornment ? "pr-24" : undefined, className)}
            {...props}
          />
          {adornment && <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1">{adornment}</div>}
        </div>
      )}
    </FieldShell>
  )
})

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  error?: string
  wrapperClassName?: string
  options: readonly { code: string; name: string }[]
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, error, wrapperClassName, options, className, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} className={wrapperClassName}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <select
            ref={ref}
            id={id}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={cn(inputClass, "appearance-none pr-10", className)}
            {...props}
          >
            {options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </div>
      )}
    </FieldShell>
  )
})

/** A checkout step card with a numbered heading (contact, shipping, delivery, payment). */
export function CheckoutSection({
  step,
  title,
  action,
  children,
}: {
  step: number
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-3 text-lg">
          <span className="grid size-7 place-items-center rounded-full bg-brand-gradient font-price text-sm text-white" aria-hidden>
            {step}
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
