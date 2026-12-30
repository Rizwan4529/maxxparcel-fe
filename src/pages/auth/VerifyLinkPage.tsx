import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { BadgeCheck, KeyRound, Link2Off, Loader2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { AuthShell, PasswordField } from "@/components/auth/AuthShell"
import { PageFallback } from "@/components/layout/PageFallback"
import { PASSWORD_HINT, activateAccount, passwordProblem, resetPassword, verifyLink, type VerifyLinkAnswer } from "@/lib/auth"
import { errorMessage } from "@/lib/api"

type State =
  | { kind: "checking" }
  | { kind: "verified"; message: string }
  | { kind: "password"; mode: "reset" | "activate"; staff: boolean }
  | { kind: "invalid"; message: string }

/**
 * Every link we email lands here: email verification, password reset and staff invitations.
 * The backend says which kind the token is.
 */
export default function VerifyLinkPage() {
  const { token = "" } = useParams()
  const [state, setState] = useState<State>({ kind: "checking" })
  const started = useRef(false)

  useEffect(() => {
    // Verifying uses the token up, so it runs once even in StrictMode
    if (started.current) return
    started.current = true
    verifyLink(token)
      .then(({ data, message }: { data: VerifyLinkAnswer; message: string }) => {
        if (data.redirect_password) setState({ kind: "password", mode: "reset", staff: Boolean(data.staff) })
        else if (data.redirect_activate_account) setState({ kind: "password", mode: "activate", staff: true })
        else setState({ kind: "verified", message: message || "Your email is verified." })
      })
      .catch((error) => setState({ kind: "invalid", message: errorMessage(error) || "This link has expired." }))
  }, [token])

  if (state.kind === "checking") return <PageFallback />

  if (state.kind === "invalid") {
    return (
      <AuthShell
        title="This link doesn't work any more"
        icon={<Link2Off className="size-7" aria-hidden />}
        description={`${state.message} Links work once and for a limited time. Ask for a new one below.`}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="xl" variant="outline" className="bg-card" asChild>
            <Link to="/forgot-password">Reset password</Link>
          </Button>
          <Button size="xl" asChild>
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  if (state.kind === "verified") {
    return (
      <AuthShell title="You're all set" icon={<BadgeCheck className="size-7" aria-hidden />} description={state.message}>
        <Button size="xl" variant="gradient" className="h-12 w-full" asChild>
          <Link to="/login">Sign in to your account</Link>
        </Button>
      </AuthShell>
    )
  }

  return <NewPasswordForm token={token} mode={state.mode} staff={state.staff} />
}

function NewPasswordForm({ token, mode, staff }: { token: string; mode: "reset" | "activate"; staff: boolean }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    const problem = passwordProblem(password)
    if (problem) found.password = problem
    else if (confirm !== password) found.confirm = "The passwords don't match."
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const { message } = await (mode === "reset" ? resetPassword(token, password) : activateAccount(token, password))
      toast.success(message || "Password saved. You can sign in now.")
      navigate(staff ? "/admin/login" : "/login", { replace: true })
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={mode === "reset" ? "Choose a new password" : "Set your password"}
      icon={<KeyRound className="size-7" aria-hidden />}
      description={mode === "reset" ? "Pick a password you don't use anywhere else." : "Choose a password to finish setting up your account."}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <PasswordField label="New password" autoComplete="new-password" value={password} onChange={setPassword} error={errors.password} hint={PASSWORD_HINT} />
        <PasswordField label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} error={errors.confirm} />
        <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
          {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
          {busy ? "Saving..." : "Save password"}
        </Button>
      </form>
    </AuthShell>
  )
}
