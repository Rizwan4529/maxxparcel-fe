import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Loader2, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { AdminAuthCard } from "@/components/admin/AdminAuthCard"
import { forgotPassword } from "@/lib/auth"
import { errorMessage } from "@/lib/api"
import { usePageMeta } from "@/hooks/use-page-meta"

/** Staff password reset: the emailed link opens /verify-link/:token, which brings staff back to the admin sign-in. */
export default function AdminForgotPasswordPage() {
  usePageMeta({ title: "Reset your admin password", noindex: true })
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { message } = await forgotPassword(email)
      setSent(message || `If ${email.trim()} has an account, a reset link is on its way.`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminAuthCard title="Reset your password" description="We'll email you a link to choose a new one. It works once and for a limited time.">
      {sent ? (
        <div className="mt-6 space-y-5">
          <p role="status" className="flex gap-3 rounded-2xl bg-success/10 p-4 text-sm text-success-ink">
            <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
            {sent}
          </p>
          <Button size="xl" variant="outline" className="w-full" asChild>
            <Link to="/admin/login">
              <ArrowLeft data-icon="inline-start" /> Back to sign in
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <TextField label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={error ?? undefined} />
          <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
            {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
            Email me a reset link
          </Button>
          <Link to="/admin/login" className="flex items-center justify-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Back to sign in
          </Link>
        </form>
      )}
    </AdminAuthCard>
  )
}
