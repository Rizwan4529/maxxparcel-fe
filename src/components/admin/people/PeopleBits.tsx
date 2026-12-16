import type { CustomerState, NewsletterStatus, StaffStatus } from "@/lib/admin/people"
import { cn } from "@/lib/utils"

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"

const TONES = ["bg-primary/12 text-primary", "bg-brand-accent/12 text-brand-accent-ink", "bg-info/12 text-info-ink", "bg-success/12 text-success-ink", "bg-warning/14 text-warning-ink"]

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?"

/** A person's photo, or their initials on a tone picked from the name (stable across renders). */
export function PersonAvatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const tone = TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]
  const box = { sm: "size-7 text-[10px]", md: "size-9 text-xs", lg: "size-12 text-sm", xl: "size-20 text-xl" }[size]
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full font-bold", box, !src && tone, className)} aria-hidden>
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : initials(name)}
    </span>
  )
}

const STATE_TONES: Record<CustomerState | StaffStatus, { pill: string; dot: string }> = {
  Active: { pill: "bg-success/12 text-success-ink", dot: "bg-success" },
  Unverified: { pill: "bg-warning/12 text-warning-ink", dot: "bg-warning" },
  Invited: { pill: "bg-info/10 text-info-ink", dot: "bg-info" },
  Locked: { pill: "bg-error/10 text-error", dot: "bg-error" },
  Deactivated: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
}

export function AccountStatePill({ state, className }: { state: CustomerState | StaffStatus; className?: string }) {
  const tone = STATE_TONES[state] ?? STATE_TONES.Active
  return (
    <span className={cn(pill, tone.pill, className)}>
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden />
      {state}
    </span>
  )
}

const NEWSLETTER: Record<Exclude<NewsletterStatus, null>, { label: string; className: string }> = {
  confirmed: { label: "Subscribed", className: "text-success-ink" },
  pending: { label: "Awaiting confirmation", className: "text-warning-ink" },
  unsubscribed: { label: "Unsubscribed", className: "text-muted-foreground" },
}

export function NewsletterText({ status }: { status: NewsletterStatus }) {
  if (!status) return <span className="text-xs text-muted-foreground">Not signed up</span>
  const n = NEWSLETTER[status]
  return <span className={cn("text-xs font-semibold whitespace-nowrap", n.className)}>{n.label}</span>
}
