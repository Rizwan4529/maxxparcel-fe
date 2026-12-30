import { useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Eye, EyeOff, Loader2, Lock } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { TextField } from "@/components/checkout/Fields"
import { AdminAuthCard } from "@/components/admin/AdminAuthCard"
import { adminLogin } from "@/lib/admin/api"
import { errorMessage } from "@/lib/api"
import { PageFallback } from "@/components/layout/PageFallback"
import { usePageMeta } from "@/hooks/use-page-meta"
import { useIsStaffSignedIn } from "@/stores/admin-auth"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Staff sign-in. Customer accounts are refused by the server; lockout and other messages are shown as it words them. */
export default function AdminLoginPage() {
  usePageMeta({ title: "Admin sign-in", noindex: true })
  const signedIn = useIsStaffSignedIn()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? "/admin"

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [remember, setRemember] = useState(true)
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (signedIn)
    return (
      <>
        <Navigate to={from.startsWith("/admin") ? from : "/admin"} replace />
        <PageFallback />
      </>
    )

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
    if (!password) next.password = "Enter your password."
    setErrors(next)
    setServerError(null)
    if (Object.keys(next).length || busy) return
    setBusy(true)
    try {
      const message = await adminLogin(email, password, remember)
      if (message) toast.success(message)
      navigate(from.startsWith("/admin") ? from : "/admin", { replace: true })
    } catch (error) {
      setServerError(errorMessage(error) || "We couldn't sign you in. Please try again.")
      setBusy(false)
    }
  }

  return (
    <AdminAuthCard title="Sign in to the admin" description="For Maxxparcel staff. Use the email your invitation was sent to.">
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        {serverError && (
          <p role="alert" className="rounded-2xl border border-error/30 bg-error/8 px-4 py-3 text-sm text-error">
            {serverError}
          </p>
        )}
        <TextField label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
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
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Checkbox id="admin-remember" checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
            <Label htmlFor="admin-remember" className="text-sm font-normal">
              Keep me signed in
            </Label>
          </div>
          <Link to="/admin/forgot-password" className="text-sm font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Lock data-icon="inline-start" />}
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AdminAuthCard>
  )
}
