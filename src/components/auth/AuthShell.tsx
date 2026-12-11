import { useEffect, useState, type ReactNode } from "react"
import { Eye, EyeOff } from "lucide-react"
import { TextField } from "@/components/checkout/Fields"
import { Logo } from "@/components/brand/Logo"

/** Card layout shared by sign in, sign up, forgot password and the emailed-link pages. */
export function AuthShell({
  title,
  description,
  icon,
  children,
  footer,
}: {
  title: string
  description?: ReactNode
  icon?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} | Maxxparcel`
    return () => {
      document.title = "Maxxparcel | PC parts, tech and digital services"
    }
  }, [title])

  return (
    <div className="relative isolate mx-auto max-w-md px-4 py-10 sm:py-16">
      <div aria-hidden className="absolute top-0 left-1/2 -z-10 size-[420px] -translate-x-1/2 rounded-full bg-primary/15 blur-[110px]" />
      <div className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        {icon ? (
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow">{icon}</span>
        ) : (
          <Logo variant="icon" tone="auto" className="size-11" />
        )}
        <h1 className="mt-5 text-2xl sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
    </div>
  )
}

/** Password input with a show / hide toggle. */
export function PasswordField({
  label = "Password",
  error,
  hint,
  autoComplete = "current-password",
  value,
  onChange,
}: {
  label?: string
  error?: string
  hint?: ReactNode
  autoComplete?: string
  value: string
  onChange: (value: string) => void
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <TextField
        label={label}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        hint={hint}
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute top-[30px] right-1.5 grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
