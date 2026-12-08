import { useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Eye, EyeOff, Loader2, Lock } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { useAdminStore } from "@/stores/admin"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Mock admin sign-in: any valid email and a password of 6+ characters works. */
export default function AdminLoginPage() {
  const session = useAdminStore((s) => s.session)
  const login = useAdminStore((s) => s.login)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? "/admin"

  const [email, setEmail] = useState("admin@maxxparcel.com")
  const [password, setPassword] = useState("demo1234")
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to={from} replace />

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
    if (password.length < 6) next.password = "Your password needs at least 6 characters."
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    window.setTimeout(() => {
      login(email.trim())
      navigate(from, { replace: true })
    }, 600)
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-night px-4 py-10">
      <div aria-hidden className="absolute -top-40 -left-32 size-[520px] rounded-full bg-primary/50 blur-[120px]" />
      <div aria-hidden className="absolute -right-24 -bottom-48 size-[480px] rounded-full bg-brand-accent/40 blur-[120px]" />

      <main className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo tone="dark" className="h-9" />
        </div>
        <div className="rounded-3xl bg-card p-6 shadow-lift sm:p-8">
          <h1 className="text-2xl">Sign in to the admin</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            This is a demo. The details below are filled in for you, or use any email and a 6+ character password.
          </p>
          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
            <div className="relative">
              <TextField
                label="Password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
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
            <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Lock data-icon="inline-start" />}
              {busy ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-sm text-white/60">
          <Link to="/" className="hover:text-white">
            Back to the store
          </Link>
        </p>
      </main>
    </div>
  )
}
