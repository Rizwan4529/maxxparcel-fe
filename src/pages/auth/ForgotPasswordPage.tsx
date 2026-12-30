import { useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { KeyRound, Loader2, MailCheck } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { AuthShell } from "@/components/auth/AuthShell"
import { forgotPassword } from "@/lib/auth"
import { errorMessage } from "@/lib/api"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ForgotPasswordPage() {
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get("email") ?? "")
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email, like name@example.com.")
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      const { message } = await forgotPassword(email)
      setSent(message || "Check your email for a link to reset your password.")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <AuthShell
        title="Check your email"
        icon={<MailCheck className="size-7" aria-hidden />}
        description={sent}
        footer={
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to sign in
          </Link>
        }
      >
        <Button variant="outline" size="xl" className="h-12 w-full bg-card" onClick={() => setSent(null)}>
          Use a different email
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Reset your password"
      icon={<KeyRound className="size-7" aria-hidden />}
      description="Enter your account's email and we'll send you a link to choose a new password."
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
        <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
          {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
          {busy ? "Sending..." : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  )
}
