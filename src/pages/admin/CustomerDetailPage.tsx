import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Gavel,
  History,
  KeyRound,
  Loader2,
  LockOpen,
  Mail,
  MailCheck,
  MapPin,
  MoreHorizontal,
  Receipt,
  ShieldCheck,
  ShieldOff,
  Trophy,
  User,
  UserX,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { HistoryLink } from "@/components/admin/HistoryLink"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { OrderStatusPill, PaymentText } from "@/components/admin/orders/OrderPills"
import { AccountStatePill, NewsletterText, PersonAvatar } from "@/components/admin/people/PeopleBits"
import { usePageMeta } from "@/hooks/use-page-meta"
import type { OrderStatus, PaymentState } from "@/lib/admin/orders"
import { CUSTOMERS_KEY, customerAction, getCustomer, type CustomerAction, type CustomerDetail } from "@/lib/admin/people"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { formatPrice, parseApiDate, timeAgo } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const dateTimeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const day = (v: string | null) => (v ? dateFmt.format(parseApiDate(v)) : "–")

/** One customer: account, orders, bids, wishlist, notifications, newsletter and what happened on the account. */
export default function CustomerDetailPage() {
  const { customerId = "" } = useParams()
  const customer = useQuery({ queryKey: [...CUSTOMERS_KEY, "detail", customerId], queryFn: ({ signal }) => getCustomer(customerId, signal) })
  usePageMeta({ title: customer.data ? customer.data.full_name || customer.data.email : "Customer", noindex: true })

  if (customer.isPending)
    return (
      <div className="grid min-h-80 place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading the customer" />
      </div>
    )
  if (!customer.data)
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
        <UserX className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-xl">This customer isn't here</h1>
        <p className="mt-1 text-sm text-muted-foreground">The account may have been removed, or the link is wrong.</p>
        <Button asChild className="mt-5" size="lg" variant="outline">
          <Link to="/admin/customers">Back to customers</Link>
        </Button>
      </div>
    )
  return <Customer c={customer.data} />
}

type ActionCopy = { title: string; text: string; confirm: string; destructive?: boolean }

function actionCopy(c: CustomerDetail, action: CustomerAction): ActionCopy {
  const name = c.full_name || c.email
  switch (action) {
    case "deactivate":
      return {
        title: `Deactivate ${name}?`,
        text: "They're signed out everywhere and can't sign in, bid or check out until you reactivate them. Their orders and history stay. They get an email saying so.",
        confirm: "Deactivate",
        destructive: true,
      }
    case "reactivate":
      return { title: `Reactivate ${name}?`, text: "They can sign in, bid and check out again. They get an email saying so.", confirm: "Reactivate" }
    case "unlock":
      return { title: `Unlock ${name}?`, text: "Clears the failed sign-in attempts so they can try their password again straight away.", confirm: "Unlock" }
    case "resend_verification":
      return { title: "Send the verification email again?", text: `A new link to confirm their email goes to ${c.email}. Older links stop working.`, confirm: "Send email" }
    case "password_reset":
      return {
        title: "Send a password reset link?",
        text: `A reset link goes to ${c.email}. You never see or set the password; they choose a new one themselves.`,
        confirm: "Send link",
      }
  }
}

function Customer({ c }: { c: CustomerDetail }) {
  const canEdit = useCan(P.updateCustomer)
  const canOrders = useCan(P.readOrder)
  const [pending, setPending] = useState<CustomerAction | null>(null)
  const act = useAdminMutation((action: CustomerAction) => customerAction(c.id, action), { invalidate: [CUSTOMERS_KEY] })
  const copy = pending ? actionCopy(c, pending) : null
  const name = c.full_name || "No name"

  return (
    <>
      <Link to="/admin/customers" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Customers
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <PersonAvatar name={c.full_name || c.email} src={c.profile_image} size="xl" className="ring-4 ring-card shadow-soft" />
        <AdminPageHeader
          className="mb-0 min-w-0 flex-1"
          title={name}
          description={
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <AccountStatePill state={c.state} />
              {c.is_verified ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <BadgeCheck className="size-3.5" aria-hidden /> Email verified
                </span>
              ) : (
                <span className="text-xs font-semibold text-warning-ink">Email not verified</span>
              )}
              <span>Customer since {day(c.joined_at)}</span>
            </span>
          }
          actions={
            <>
              <HistoryLink type="user" id={c.user_id} />
              {canEdit ? (
              <>
                {c.deactivated ? (
                  <Button size="xl" onClick={() => setPending("reactivate")}>
                    <ShieldCheck data-icon="inline-start" /> Reactivate
                  </Button>
                ) : c.locked ? (
                  <Button size="xl" onClick={() => setPending("unlock")}>
                    <LockOpen data-icon="inline-start" /> Unlock account
                  </Button>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-xl" variant="outline" aria-label="Account actions">
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuItem disabled={c.deactivated} onSelect={() => setPending("password_reset")}>
                      <KeyRound aria-hidden /> Send password reset
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={c.is_verified || c.deactivated} onSelect={() => setPending("resend_verification")}>
                      <MailCheck aria-hidden /> Resend verification
                    </DropdownMenuItem>
                    {c.locked && !c.deactivated && (
                      <DropdownMenuItem onSelect={() => setPending("unlock")}>
                        <LockOpen aria-hidden /> Unlock account
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    {c.deactivated ? (
                      <DropdownMenuItem onSelect={() => setPending("reactivate")}>
                        <ShieldCheck aria-hidden /> Reactivate
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem variant="destructive" onSelect={() => setPending("deactivate")}>
                        <ShieldOff aria-hidden /> Deactivate account
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
              ) : null}
            </>
          }
        />
      </div>

      {c.locked && !c.deactivated && (
        <p className="mb-5 rounded-2xl border border-error/25 bg-error/8 px-4 py-3 text-sm text-error">
          <span className="font-semibold">Locked out</span> after {c.login_attempts} failed sign-in attempts. {canEdit ? "Unlock the account to let them try again now." : ""}
        </p>
      )}

      <dl className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border shadow-soft sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Orders" value={String(c.all_orders_count)} />
        <Stat label="Spent" value={formatPrice(Number(c.total_spent))} note={Number(c.refunded_total) > 0 ? `${formatPrice(Number(c.refunded_total))} refunded` : undefined} />
        <Stat label="Bids" value={String(c.bids.count)} note={c.bids.lots ? `on ${c.bids.lots} ${c.bids.lots === 1 ? "product" : "products"}` : undefined} />
        <Stat label="Auctions won" value={String(c.bids.won)} />
        <Stat label="Wishlist" value={String(c.wishlist_count)} note={c.wishlist_count === 1 ? "item saved" : "items saved"} className="col-span-2 sm:col-span-1" />
      </dl>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Card
            title="Orders"
            icon={<Receipt />}
            action={
              canOrders && c.all_orders_count > c.orders.length ? (
                <Link to={`/admin/orders?q=${encodeURIComponent(c.email)}`} className="text-sm font-medium text-primary hover:underline">
                  All {c.all_orders_count}
                </Link>
              ) : null
            }
            flush
          >
            {c.orders.length === 0 ? (
              <Empty text="No orders yet." />
            ) : (
              <ul className="divide-y">
                {c.orders.map((o) => (
                  <li key={o.id}>
                    <Link to={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-muted/50">
                      <span className="w-24 font-semibold tabular-nums">{o.order_number}</span>
                      <span className="w-28 text-sm text-muted-foreground tabular-nums">{day(o.created_at)}</span>
                      <span className="text-xs text-muted-foreground">{o.type === "Auction" ? "Auction win" : "Sale"}</span>
                      <span className="ml-auto flex items-center gap-3">
                        <PaymentText state={o.payment_state as PaymentState} />
                        <OrderStatusPill status={o.status as OrderStatus} label={o.status_label} />
                        <span className="w-20 text-right font-semibold tabular-nums">{formatPrice(Number(o.total_amount))}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Bids and wins" icon={<Gavel />} flush>
            {c.bids.recent.length === 0 ? (
              <Empty text="No bids yet." />
            ) : (
              <ul className="divide-y">
                {c.bids.recent.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", b.status === "Won" ? "bg-success/12 text-success-ink" : "bg-muted text-muted-foreground")}>
                      {b.status === "Won" ? <Trophy className="size-4" aria-hidden /> : <Gavel className="size-4" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{b.product ?? "Removed product"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <Link to={`/admin/auctions/${b.auction_id}/results`} className="hover:text-primary">
                          {b.auction ?? "Auction"}
                        </Link>{" "}
                        · {timeAgo(parseApiDate(b.created_at))}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{formatPrice(b.amount)}</p>
                      <p className={cn("text-xs", b.status === "Won" ? "font-semibold text-success-ink" : "text-muted-foreground")}>{b.status}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Activity c={c} />
        </div>

        <aside className="space-y-5">
          <Card title="Account" icon={<User />}>
            <dl className="space-y-3 text-sm">
              <Row label="Email">
                <a href={`mailto:${c.email}`} className="break-all hover:text-primary">
                  {c.email}
                </a>
              </Row>
              <Row label="Phone">{c.mobile || <span className="text-muted-foreground">Not given</span>}</Row>
              {c.country && <Row label="Country">{c.country}</Row>}
              <Row label="Last sign-in">{c.last_login ? dateTimeFmt.format(parseApiDate(c.last_login)) : <span className="text-muted-foreground">Not recorded</span>}</Row>
              <Row label="Failed sign-ins">
                <span className={cn("tabular-nums", c.login_attempts > 0 && "font-semibold text-warning-ink")}>{c.login_attempts}</span>
              </Row>
              <Row label="Saved card">{c.has_stripe_customer ? "Stripe customer on file" : <span className="text-muted-foreground">None</span>}</Row>
            </dl>
            <p className="mt-4 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Passwords are never shown or set here. Send a reset link instead.</p>
          </Card>

          <Card title="Addresses" icon={<MapPin />}>
            {c.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No saved addresses.</p>
            ) : (
              <ul className="space-y-4">
                {c.addresses.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p className="flex items-center gap-2 font-semibold">
                      {a.label || a.full_name}
                      {a.is_default && <span className="rounded-md bg-primary/10 px-1.5 py-px text-[11px] font-semibold text-primary">Default</span>}
                    </p>
                    <address className="not-italic leading-relaxed text-muted-foreground">
                      {a.label && a.full_name && (
                        <>
                          {a.full_name}
                          <br />
                        </>
                      )}
                      {a.address}
                      {a.address_2 && `, ${a.address_2}`}
                      <br />
                      {[a.city_name, a.state_name, a.postal_code].filter(Boolean).join(", ")}
                      {a.country && (
                        <>
                          <br />
                          {a.country.name}
                        </>
                      )}
                      {a.phone && (
                        <>
                          <br />
                          {a.phone}
                        </>
                      )}
                    </address>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Newsletter" icon={<Mail />}>
            <NewsletterText status={c.newsletter} />
            {c.newsletter_detail && (
              <dl className="mt-3 space-y-2 text-sm">
                {c.newsletter_detail.source && <Row label="Signed up from">{c.newsletter_detail.source}</Row>}
                {c.newsletter_detail.confirmed_at && <Row label="Confirmed">{day(c.newsletter_detail.confirmed_at)}</Row>}
                {c.newsletter_detail.unsubscribed_at && <Row label="Unsubscribed">{day(c.newsletter_detail.unsubscribed_at)}</Row>}
                {c.newsletter_detail.topics.length > 0 && (
                  <div>
                    <dt className="sr-only">Topics</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {c.newsletter_detail.topics.map((t) => (
                        <span key={t} className="rounded-full border px-2 py-0.5 text-xs">
                          {t}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </Card>

          <Card title="Notifications" icon={<Bell />} action={<span className="text-xs text-muted-foreground tabular-nums">{c.notifications.count} sent · {c.notifications.unread} unread</span>}>
            {c.notifications.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing sent yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {c.notifications.recent.map((n) => (
                  <li key={n.id} className="flex items-start gap-2.5 text-sm">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.is_read ? "bg-border" : "bg-primary")} aria-label={n.is_read ? "Read" : "Unread"} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2">{n.title}</span>
                      <span className="text-xs text-muted-foreground">{timeAgo(parseApiDate(n.created_at))}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={copy?.title ?? ""}
        description={copy?.text ?? ""}
        confirmLabel={copy?.confirm}
        destructive={copy?.destructive ?? false}
        onConfirm={() => act.mutateAsync(pending as CustomerAction)}
      />
    </>
  )
}

function Activity({ c }: { c: CustomerDetail }) {
  const canAudit = useCan(P.readAudit)
  const [all, setAll] = useState(false)
  const shown = all ? c.activity : c.activity.slice(0, 8)
  return (
    <Card title="Account activity" icon={<History />} flush>
      {c.activity.length === 0 ? (
        <Empty text="Nothing recorded yet." />
      ) : (
        <ol className="px-5 py-4">
          {shown.map((e, i) => (
            <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
              {i < shown.length - 1 && <span className="absolute top-5 bottom-0 left-[5px] w-px bg-border" aria-hidden />}
              <span
                className={cn(
                  "relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-card",
                  e.severity === "warning" ? "bg-warning" : e.severity === "error" || e.severity === "critical" ? "bg-error" : e.actor_type === "customer" ? "bg-muted-foreground/50" : "bg-primary",
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{e.action_label}</span>
                  {e.actor_type !== "customer" && e.actor_repr && <span className="text-muted-foreground"> by {e.actor_repr.replace(/\s*<.*>$/, "")}</span>}
                </p>
                {e.message && <p className="line-clamp-2 text-xs text-muted-foreground">{e.message}</p>}
                <time className="text-xs text-muted-foreground/80" dateTime={parseApiDate(e.created_at).toISOString()}>
                  {dateTimeFmt.format(parseApiDate(e.created_at))}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
      {(canAudit || c.activity.length > 8) && (
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3">
          {c.activity.length > 8 ? (
            <button type="button" onClick={() => setAll((v) => !v)} className="text-sm font-medium text-primary hover:underline" aria-expanded={all}>
              {all ? "Show fewer" : `Show the last ${c.activity.length}`}
            </button>
          ) : (
            <span />
          )}
          {canAudit && (
            <Link to={`/admin/activity?q=${encodeURIComponent(c.email)}`} className="text-sm font-medium text-primary hover:underline">
              Open in the activity log
            </Link>
          )}
        </div>
      )}
    </Card>
  )
}

function Stat({ label, value, note, className }: { label: string; value: string; note?: string; className?: string }) {
  return (
    <div className={cn("bg-card px-4 py-3.5", className)}>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-heading text-xl font-extrabold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="px-5 py-6 text-center text-sm text-muted-foreground">{text}</p>
}

function Card({ title, icon, action, children, flush }: { title: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; flush?: boolean }) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-soft">
      <header className="flex items-center justify-between gap-2 border-b px-5 py-4">
        <h2 className="flex items-center gap-2 font-heading text-base font-bold [&_svg]:size-4 [&_svg]:text-primary">
          {icon}
          {title}
        </h2>
        {action}
      </header>
      <div className={flush ? undefined : "p-5"}>{children}</div>
    </section>
  )
}
