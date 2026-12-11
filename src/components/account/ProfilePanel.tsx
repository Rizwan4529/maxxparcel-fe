import { useEffect, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Loader2, LogOut } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { TextField } from "@/components/checkout/Fields"
import { PasswordField } from "@/components/auth/AuthShell"
import { useUser } from "@/stores/auth"
import { PASSWORD_HINT, changePassword, logout, passwordProblem, updateProfile } from "@/lib/auth"
import { getAccountNewsletter, setAccountNewsletter } from "@/lib/newsletter"
import { errorMessage } from "@/lib/api"

const card = "rounded-3xl border bg-card p-5 shadow-soft sm:p-7"

/** Name and phone, newsletter, password and sign out. */
export function ProfilePanel() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <DetailsCard />
      <div className="space-y-5">
        <NewsletterCard />
        <PasswordCard />
        <SignOutCard />
      </div>
    </div>
  )
}

function DetailsCard() {
  const user = useUser()
  const [firstName, setFirstName] = useState(user?.first_name ?? "")
  const [lastName, setLastName] = useState(user?.last_name ?? "")
  const [mobile, setMobile] = useState(user?.mobile ?? "")
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ firstName?: string; lastName?: string }>({})

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const next = {
      firstName: firstName.trim() ? undefined : "Enter your first name.",
      lastName: lastName.trim() ? undefined : "Enter your last name.",
    }
    setErrors(next)
    if (next.firstName || next.lastName) return
    setSaving(true)
    try {
      await updateProfile({ first_name: firstName.trim(), last_name: lastName.trim(), mobile: mobile.trim() || null })
      toast.success("Profile saved")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className={card}>
      <h2 className="text-xl">Your details</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <TextField label="First name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} error={errors.firstName} />
        <TextField label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} error={errors.lastName} />
        <TextField
          label="Email"
          value={user?.email ?? ""}
          readOnly
          disabled
          wrapperClassName="sm:col-span-2"
          hint="Your sign-in email. Contact support to change it."
        />
        <TextField label="Phone" optional type="tel" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} wrapperClassName="sm:col-span-2" />
      </div>
      <Button type="submit" size="xl" className="mt-6 w-full sm:w-auto" disabled={saving}>
        {saving && <Loader2 className="animate-spin" data-icon="inline-start" />} Save details
      </Button>
    </form>
  )
}

function NewsletterCard() {
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getAccountNewsletter()
      .then((n) => {
        setSubscribed(n.subscribed)
        setStatus(n.status)
      })
      .catch(() => setSubscribed(false))
  }, [])

  const toggle = async (on: boolean) => {
    setBusy(true)
    try {
      const n = await setAccountNewsletter(on, "profile")
      setSubscribed(n.subscribed)
      setStatus(n.status)
      toast.success(on ? "You're subscribed" : "You're unsubscribed")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={card}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl">Newsletter</h2>
          <p className="mt-1 text-sm text-muted-foreground">New products, auctions and deals, about once a week.</p>
          {status === "pending" && <p className="mt-1 text-sm text-warning-ink">Check your inbox to confirm your subscription.</p>}
        </div>
        <Switch
          checked={!!subscribed}
          disabled={subscribed === null || busy}
          onCheckedChange={toggle}
          aria-label="Email me new products, auctions and deals"
        />
      </div>
    </div>
  )
}

function PasswordCard() {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({})

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const found = { current: current ? undefined : "Enter your current password.", next: passwordProblem(next) ?? undefined }
    setErrors(found)
    if (found.current || found.next) return
    setSaving(true)
    try {
      await changePassword(current, next)
      setCurrent("")
      setNext("")
      toast.success("Password changed")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className={card}>
      <h2 className="text-xl">Change password</h2>
      <div className="mt-5 space-y-4">
        <PasswordField label="Current password" value={current} onChange={setCurrent} error={errors.current} />
        <PasswordField label="New password" autoComplete="new-password" value={next} onChange={setNext} error={errors.next} hint={PASSWORD_HINT} />
      </div>
      <Button type="submit" size="xl" variant="outline" className="mt-6 w-full bg-card sm:w-auto" disabled={saving}>
        {saving && <Loader2 className="animate-spin" data-icon="inline-start" />} Change password
      </Button>
    </form>
  )
}

function SignOutCard() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  return (
    <div className={`${card} flex flex-wrap items-center justify-between gap-4`}>
      <div>
        <h2 className="text-xl">Sign out</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your cart and wishlist stay on this device.</p>
      </div>
      <Button
        size="xl"
        variant="outline"
        className="bg-card"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await logout()
          navigate("/", { replace: true })
          toast.success("Signed out")
        }}
      >
        <LogOut data-icon="inline-start" /> Sign out
      </Button>
    </div>
  )
}
