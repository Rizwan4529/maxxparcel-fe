import { useState, type FormEvent } from "react"
import { Link, Navigate, useSearchParams } from "react-router-dom"
import { Loader2, MailCheck, UserPlus } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { TextField } from "@/components/checkout/Fields"
import { AuthShell, PasswordField } from "@/components/auth/AuthShell"
import { ResendButton } from "@/components/auth/ResendButton"
import { PASSWORD_HINT, passwordProblem, signup, safeNext } from "@/lib/auth"
import { errorMessage } from "@/lib/api"
import { useIsSignedIn } from "@/stores/auth"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Errors = Partial<Record<"firstName" | "lastName" | "email" | "password", string>>

export default function SignupPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get("next"))
  const signedIn = useIsSignedIn()

  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", newsletter: true })
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  if (signedIn) return <Navigate to={next} replace />

  const set = (key: keyof typeof form) => (value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const found: Errors = {}
    if (!form.firstName.trim()) found.firstName = "Enter your first name."
    if (!form.lastName.trim()) found.lastName = "Enter your last name."
    if (!EMAIL_RE.test(form.email.trim())) found.email = "Enter a valid email, like name@example.com."
    const problem = passwordProblem(form.password)
    if (problem) found.password = problem
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await signup(form)
      setSentTo(form.email.trim().toLowerCase())
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        icon={<MailCheck className="size-7" aria-hidden />}
        description={
          <>
            We sent a link to <strong className="text-foreground">{sentTo}</strong>. Open it to verify your email, then
            sign in.
          </>
        }
        footer={
          <Link to={`/login?email=${encodeURIComponent(sentTo)}${next !== "/account" ? `&next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
            Go to sign in
          </Link>
        }
      >
        <p className="mb-4 text-sm text-muted-foreground">Nothing yet? Check your spam folder, or get a new link.</p>
        <ResendButton email={sentTo} />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Create your account"
      description="Check out faster, track every order and save your addresses."
      footer={
        <>
          Already have an account?{" "}
          <Link to={`/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" autoComplete="given-name" value={form.firstName} onChange={(e) => set("firstName")(e.target.value)} error={errors.firstName} />
          <TextField label="Last name" autoComplete="family-name" value={form.lastName} onChange={(e) => set("lastName")(e.target.value)} error={errors.lastName} />
        </div>
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email")(e.target.value)} error={errors.email} />
        <PasswordField
          autoComplete="new-password"
          value={form.password}
          onChange={set("password")}
          error={errors.password}
          hint={PASSWORD_HINT}
        />
        <div className="flex items-start gap-2.5">
          <Checkbox
            id="newsletter"
            checked={form.newsletter}
            onCheckedChange={(v) => set("newsletter")(v === true)}
            className="mt-0.5 size-[18px]"
          />
          <Label htmlFor="newsletter" className="cursor-pointer text-sm leading-snug font-normal text-muted-foreground">
            Email me new products, auctions and deals. Unsubscribe any time.
          </Label>
        </div>
        <Button type="submit" size="xl" variant="gradient" className="h-12 w-full" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <UserPlus data-icon="inline-start" />}
          {busy ? "Creating your account..." : "Create account"}
        </Button>
      </form>
    </AuthShell>
  )
}
