import { useState, type FormEvent } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { Loader2, LogIn, MailCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { TextField } from "@/components/checkout/Fields"
import { AuthShell, PasswordField } from "@/components/auth/AuthShell"
import { EmailNotVerifiedError, login, resendVerification, safeNext } from "@/lib/auth"
import { errorMessage } from "@/lib/api"
import { useIsSignedIn } from "@/stores/auth"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get("next"))
  const signedIn = useIsSignedIn()
  const navigate = useNavigate()

  const [email, setEmail] = useState(params.get("email") ?? "")
  const [password, setPassword] = useState("")
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)
  const [unverified, setUnverified] = useState<string | null>(null)

  if (signedIn && !busy) return <Navigate to={next} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!EMAIL_RE.test(email.trim())) found.email = "Enter a valid email, like name@example.com."
    if (!password) found.password = "Enter your password."
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const user = await login(email, password, remember)
      toast.success(user.first_name ? `Welcome back, ${user.first_name}` : "Welcome back")
      navigate(next, { replace: true })
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) setUnverified(error.message)
      else toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  if (unverified) {
    return (
      <AuthShell title="Verify your email" icon={<MailCheck className="size-7" aria-hidden />} description={unverified}>
        <div className="space-y-3">
          <ResendButton email={email} />
          <Button variant="ghost" className="h-11 w-full" onClick={() => setUnverified(null)}>
            Back to sign in
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Sign in"
      description="Track orders, save addresses and check out faster."
      footer={
        <>
          New to Maxxparcel?{" "}
          <Link to={`/signup${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <PasswordField value={password} onChange={setPassword} error={errors.password} />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Checkbox id="remember" checked={remember} onCheckedChange={(v) => setRemember(v === true)} className="size-[18px]" />
            <Label htmlFor="remember" className="cursor-pointer text-sm font-normal">
              Keep me signed in
            </Label>
          </div>
          <Link to={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`} className="text-sm font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <LogIn data-icon="inline-start" />}
          {busy ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  )
}

/** "Send the link again", with the server's wait time when it refuses. */
export function ResendButton({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    try {
      const { message } = await resendVerification(email)
      toast.success(message || "We sent you a new link.")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button size="xl" className="h-12 w-full" onClick={send} disabled={busy}>
      {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
      Send the link again
    </Button>
  )
}
