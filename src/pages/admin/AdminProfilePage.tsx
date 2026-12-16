import { useEffect, useState, type FormEvent } from "react"
import { useLocation } from "react-router-dom"
import { KeyRound, Loader2, ShieldCheck, UserRound } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { PasswordField } from "@/components/auth/AuthShell"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { changeAdminPassword, updateAdminProfile } from "@/lib/admin/api"
import { errorMessage } from "@/lib/api"
import { PASSWORD_HINT, passwordProblem } from "@/lib/auth"
import { usePageMeta } from "@/hooks/use-page-meta"
import { useAdminAuthStore, useAdminUser } from "@/stores/admin-auth"

/** The staff member's own account: name and phone, password, and what their role allows. */
export default function AdminProfilePage() {
  usePageMeta({ title: "Your profile", noindex: true })
  const { hash } = useLocation()

  useEffect(() => {
    if (hash === "#password") document.getElementById("password")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [hash])

  return (
    <div className="mx-auto max-w-3xl">
      <AdminPageHeader title="Your profile" description="How you appear in the activity log, and how you sign in." />
      <div className="space-y-6">
        <ProfileCard />
        <PasswordCard />
        <RoleCard />
      </div>
    </div>
  )
}

function Card({ id, icon, title, text, children }: { id?: string; icon: React.ReactNode; title: string; text: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id ?? title}-title`} className="scroll-mt-24 rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">{icon}</span>
        <div>
          <h2 id={`${id ?? title}-title`} className="text-lg">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function ProfileCard() {
  const user = useAdminUser()
  const [first, setFirst] = useState(user?.first_name ?? "")
  const [last, setLast] = useState(user?.last_name ?? "")
  const [mobile, setMobile] = useState(user?.mobile ?? "")
  const [errors, setErrors] = useState<{ first?: string; last?: string }>({})
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!first.trim()) found.first = "Enter your first name."
    if (!last.trim()) found.last = "Enter your last name."
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const message = await updateAdminProfile({ first_name: first.trim(), last_name: last.trim(), mobile: mobile.trim() || null })
      toast.success(message || "Profile saved")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card icon={<UserRound className="size-5" aria-hidden />} title="Details" text={`Signed in as ${user?.email ?? ""}. Your email can't be changed here.`}>
      <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField label="First name" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} error={errors.first} />
        <TextField label="Last name" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} error={errors.last} />
        <TextField label="Phone" type="tel" autoComplete="tel" optional value={mobile} onChange={(e) => setMobile(e.target.value)} className="sm:col-span-2" />
        <div className="sm:col-span-2">
          <Button type="submit" size="xl" disabled={busy}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />} Save details
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PasswordCard() {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!current) found.current = "Enter your current password."
    const problem = passwordProblem(next)
    if (problem) found.next = problem
    else if (confirm !== next) found.confirm = "The passwords don't match."
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const { message } = await changeAdminPassword(current, next)
      toast.success(message || "Password changed")
      setCurrent("")
      setNext("")
      setConfirm("")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card id="password" icon={<KeyRound className="size-5" aria-hidden />} title="Password" text="Use one you don't use anywhere else.">
      <form onSubmit={save} noValidate className="grid gap-4 sm:max-w-md">
        <PasswordField label="Current password" value={current} onChange={setCurrent} error={errors.current} />
        <PasswordField label="New password" autoComplete="new-password" value={next} onChange={setNext} error={errors.next} hint={PASSWORD_HINT} />
        <PasswordField label="Confirm new password" autoComplete="new-password" value={confirm} onChange={setConfirm} error={errors.confirm} />
        <div>
          <Button type="submit" size="xl" disabled={busy}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />} Change password
          </Button>
        </div>
      </form>
    </Card>
  )
}

function RoleCard() {
  const user = useAdminUser()
  const permissions = useAdminAuthStore((s) => s.permissions)
  const access = user?.role?.access ?? []
  const everything = Boolean(permissions.su)
  return (
    <Card icon={<ShieldCheck className="size-5" aria-hidden />} title={user?.role?.name ?? "Your role"} text="What your role lets you do. Ask an admin to change it.">
      {everything ? (
        <p className="text-sm">Full access: this role can do everything in the admin.</p>
      ) : access.length === 0 ? (
        <p className="text-sm text-muted-foreground">This role has no permissions yet.</p>
      ) : (
        <dl className="divide-y rounded-xl border">
          {access.map((a) => (
            <div key={a.area} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <dt className="text-sm font-medium">{a.area}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {a.actions.map((action) => (
                  <span key={action} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary capitalize">
                    {action}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  )
}
