import { useEffect, useState } from "react"
import { MailWarning } from "lucide-react"
import { ResendButton } from "@/components/auth/ResendButton"
import { api } from "@/lib/api"
import { useUser } from "@/stores/auth"

/** A slim notice while the account's email still needs verifying (checked once per visit to the account). */
export function VerificationBanner() {
  const user = useUser()
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let live = true
    api<{ is_verified?: boolean }>("user/v1/profile/")
      .then((p) => live && setPending(p.is_verified === false))
      .catch(() => null)
    return () => {
      live = false
    }
  }, [])

  if (!pending || !user) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-info/30 bg-info/10 px-4 py-3 text-sm">
      <MailWarning className="size-4 shrink-0 text-info-ink" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Please verify your email.</span>{" "}
        <span className="text-muted-foreground">We sent a link to {user.email}. Some emails won't reach you until it's confirmed.</span>
      </p>
      <ResendButton email={user.email} compact />
    </div>
  )
}
