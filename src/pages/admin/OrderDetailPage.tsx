import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  Ban,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Gavel,
  History,
  Loader2,
  Mail,
  MailCheck,
  MapPin,
  MoreHorizontal,
  NotebookPen,
  PackageSearch,
  Trash2,
  User,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { HistoryLink } from "@/components/admin/HistoryLink"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { LabelPanel } from "@/components/admin/orders/LabelPanel"
import { NextStepBox } from "@/components/admin/orders/NextStepBox"
import { ContentsTag, OrderStatusPill, PaymentText } from "@/components/admin/orders/OrderPills"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  LABELS_KEY,
  NEXT_STATUSES,
  ORDERS_KEY,
  SERVICE_LABELS,
  addNote,
  cancelOrder,
  deleteNote,
  getLabelConfig,
  getOrder,
  getTimeline,
  listNotes,
  orderStatusText,
  resendConfirmation,
  updateOrder,
  type Fault,
  type OrderDetail,
  type OrderStatus,
} from "@/lib/admin/orders"
import { G } from "@/lib/admin/guide-targets"
import { nextStep, type NextStepAction } from "@/lib/admin/next-step"
import { orderNextTalk } from "@/lib/admin/listen"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useAdminAuthStore, useCan } from "@/stores/admin-auth"
import { usePageSpeech } from "@/stores/page-speech"
import { cn } from "@/lib/utils"

const when = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const fmt = (v: string | null | undefined) => (v ? when.format(parseApiDate(v)) : "")
const money = (v: string | number | null | undefined) => formatPrice(Number(v ?? 0))

/** One order: items, totals, payment and refunds, shipping and labels, the timeline and staff notes. */
export default function OrderDetailPage() {
  const { orderId = "" } = useParams()
  const order = useQuery({ queryKey: [...ORDERS_KEY, "detail", orderId], queryFn: ({ signal }) => getOrder(orderId, signal) })
  usePageMeta({ title: order.data ? `Order ${order.data.order_number}` : "Order", noindex: true })

  if (order.isPending)
    return (
      <div className="grid min-h-80 place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading the order" />
      </div>
    )
  if (!order.data)
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
        <PackageSearch className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-xl">This order isn't here</h1>
        <p className="mt-1 text-sm text-muted-foreground">It may have been removed, or the link is wrong.</p>
        <Button asChild className="mt-5" size="lg" variant="outline">
          <Link to="/admin/orders">Back to orders</Link>
        </Button>
      </div>
    )
  return <Order order={order.data} />
}

function Order({ order }: { order: OrderDetail }) {
  const canEdit = useCan(P.updateOrder)
  const canLabel = useCan(P.shippingLabel)
  /** Change status is open, with this status chosen (null = the first one) */
  const [changing, setChanging] = useState<{ status: OrderStatus | null } | null>(null)
  const [addingTracking, setAddingTracking] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [resending, setResending] = useState(false)
  const resend = useAdminMutation(() => resendConfirmation(order.id), { invalidate: [[...ORDERS_KEY, "timeline", String(order.id)]] })
  const services = order.contents === "Services"
  const paid = order.payment_state !== "Unpaid"
  const next = NEXT_STATUSES[order.status].filter((s) => !(services && s === "Shipped") && !(paid && s === "Cancelled"))
  const canRefund = paid && order.status === "Processing" && !order.request
  const openRequest = order.request && ["Pending", "Approved"].includes(order.request.status)

  const config = useQuery({ queryKey: [...LABELS_KEY, "config"], queryFn: ({ signal }) => getLabelConfig(signal), staleTime: 60_000, enabled: canLabel && !services })
  const step = nextStep(
    { ...order, hasLabel: order.shipments.some((s) => s.status === "purchased") },
    { canEdit, canLabel, labelsReady: Boolean(config.data?.configured && config.data.ship_from_ready) },
  )
  usePageSpeech(
    [
      `Order ${order.order_number}, from ${order.customer.full_name || order.customer.email}.`,
      `It's ${money(order.total_amount)} in total.`,
      `They bought ${order.items.map((i) => i.product?.title ?? "a removed product").join(", ")}.`,
      step.text,
    ],
    orderNextTalk(step),
  )
  const doStep = (action: NextStepAction) => {
    if (action.kind === "status") return setChanging({ status: action.status })
    if (action.kind === "tracking") setAddingTracking(true)
    document.getElementById("order-shipping")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <>
      <Link to="/admin/orders" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Orders
      </Link>
      <AdminPageHeader
        title={`Order ${order.order_number}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <OrderStatusPill status={order.status} label={order.status_label} />
            <ContentsTag contents={order.contents} />
            <span>
              {order.type === "Auction" ? "Auction win" : "Sale"} · placed {fmt(order.created_at)}
            </span>
          </span>
        }
        actions={
          <>
            <HistoryLink type="order" id={order.id} className="max-sm:hidden" />
            {canEdit ? (
            <>
              {next.length > 0 && (
                <Button size="xl" variant="outline" className="max-sm:px-2.5! max-sm:text-sm" onClick={() => setChanging({ status: null })}>
                  Change status
                </Button>
              )}
              {canRefund && (
                <Button size="xl" variant="outline" className="max-sm:px-2.5! max-sm:text-sm" data-guide={G.cancelRefund} onClick={() => setCancelling(true)}>
                  <Ban data-icon="inline-start" className="max-sm:hidden" /> Cancel and refund
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-xl" variant="outline" aria-label="More actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem disabled={!paid} onSelect={() => setResending(true)}>
                    <Mail aria-hidden /> Resend confirmation
                  </DropdownMenuItem>
                  {order.payment?.dashboard_url && (
                    <DropdownMenuItem asChild>
                      <a href={order.payment.dashboard_url} target="_blank" rel="noreferrer">
                        <ExternalLink aria-hidden /> Open in Stripe
                      </a>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
            ) : null}
          </>
        }
      />

      {config.isLoading ? <Skeleton className="mb-5 h-28 rounded-2xl sm:h-20" /> : <NextStepBox step={step} onAction={doStep} />}

      {order.request && !openRequest && (
        <Link
          to={`/admin/requests?open=${order.request.id}`}
          className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-ink hover:bg-warning/15"
        >
          <span>
            <span className="font-semibold">{order.request.type} request</span> · {order.request.status}
          </span>
          <span className="font-semibold">Open the request →</span>
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Items order={order} />
          {!services && <LabelPanel order={order} addingTracking={addingTracking} onAddingTracking={setAddingTracking} />}
          {services && (
            <p className="rounded-2xl border bg-card px-5 py-4 text-sm text-muted-foreground shadow-soft">
              Services only: nothing to ship. Mark it as <strong className="text-foreground">Completed</strong> when the work is delivered; the customer gets an email.
            </p>
          )}
          <Timeline orderId={order.id} />
        </div>
        <aside className="space-y-5">
          <Customer order={order} />
          <Payment order={order} />
          <Notes orderId={order.id} />
        </aside>
      </div>

      {changing && <StatusDialog order={order} options={next} initial={changing.status} onClose={() => setChanging(null)} />}
      {cancelling && <CancelDialog order={order} onClose={() => setCancelling(false)} />}
      <ConfirmDialog
        open={resending}
        onOpenChange={setResending}
        title="Send the confirmation again?"
        description={`${order.customer.full_name} gets the order confirmation for ${order.order_number} again at ${order.customer.email}.`}
        confirmLabel="Send email"
        destructive={false}
        onConfirm={() => resend.mutateAsync(undefined)}
      />
    </>
  )
}

function Card({ title, icon, action, children, className }: { title: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border bg-card shadow-soft", className)}>
      <header className="flex items-center justify-between gap-2 border-b px-5 py-4">
        <h2 className="flex items-center gap-2 font-heading text-base font-bold [&_svg]:size-4 [&_svg]:text-primary">
          {icon}
          {title}
        </h2>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

function Items({ order }: { order: OrderDetail }) {
  const discount = Number(order.discount)
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-soft">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <h2 className="font-heading text-base font-bold">
          {order.items.length} {order.items.length === 1 ? "item" : "items"}
        </h2>
        {order.auction && (
          <Link to={`/admin/auctions/${order.auction.auction_id}/results`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <Gavel className="size-4" aria-hidden /> {order.auction.auction_name}
          </Link>
        )}
      </header>
      <ul className="divide-y">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 px-5 py-3.5">
            <span className="size-14 shrink-0 overflow-hidden rounded-xl border bg-muted">
              {item.product?.front_image && <img src={item.product.front_image} alt="" className="size-full object-cover" loading="lazy" />}
            </span>
            <div className="min-w-0 flex-1">
              {item.product ? (
                <Link to={`/admin/products/${item.product.id}`} className="line-clamp-2 font-medium hover:text-primary">
                  {item.product.title}
                </Link>
              ) : (
                <span className="text-muted-foreground">Removed product</span>
              )}
              <p className="text-xs text-muted-foreground">
                {item.product?.product_type}
                {item.product?.category && ` · ${item.product.category.name}`}
                {item.product && (
                  <>
                    {" · "}
                    <a href={`/product/${item.product.slug}`} target="_blank" rel="noreferrer" className="hover:text-primary">
                      View in shop
                    </a>
                  </>
                )}
              </p>
            </div>
            <div className="text-right text-sm whitespace-nowrap tabular-nums">
              <p className="font-semibold">{money(Number(item.unit_price) * item.quantity)}</p>
              {item.quantity > 1 && (
                <p className="text-xs text-muted-foreground">
                  {item.quantity} × {money(item.unit_price)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <dl className="space-y-1.5 border-t bg-muted/30 px-5 py-4 text-sm">
        <Row label="Subtotal" value={money(order.sub_total)} />
        {discount > 0 && <Row label={order.promo_code ? `Code ${order.promo_code}` : "Discount"} value={`−${money(discount)}`} tone="text-success-ink" />}
        {order.contents !== "Services" && <Row label={`Shipping${order.shipping_method ? ` (${order.shipping_method})` : ""}`} value={Number(order.shipping_fee) ? money(order.shipping_fee) : "Free"} />}
        {Number(order.taxes) > 0 && <Row label="Tax" value={money(order.taxes)} />}
        <div className="flex items-baseline justify-between border-t pt-2 font-heading text-base font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{money(order.total_amount)}</dd>
        </div>
      </dl>
    </section>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums", tone)}>{value}</dd>
    </div>
  )
}

function Customer({ order }: { order: OrderDetail }) {
  const a = order.shipping_address
  const lines = a
    ? [a.full_name, a.address, a.address_2, [a.city_name, a.state_name, a.postal_code].filter(Boolean).join(", "), a.country?.name, a.phone].filter(Boolean)
    : []
  return (
    <Card title="Customer" icon={<User />}>
      <p className="font-semibold">{order.customer.full_name}</p>
      <a href={`mailto:${order.customer.email}`} className="block truncate text-sm text-primary hover:underline">
        {order.customer.email}
      </a>
      {order.customer.mobile && <p className="text-sm text-muted-foreground">{order.customer.mobile}</p>}
      <Link to={`/admin/orders?q=${encodeURIComponent(order.customer.email)}`} className="mt-2 inline-block text-xs font-medium text-muted-foreground hover:text-primary">
        Every order from this customer →
      </Link>
      {order.contents !== "Services" && (
        <div className="mt-4 border-t pt-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
            <MapPin className="size-3.5" aria-hidden /> Ship to (as ordered)
          </p>
          {lines.length ? (
            <address className="text-sm leading-relaxed not-italic">
              {lines.map((l, i) => (
                <span key={i} className="block">
                  {l}
                </span>
              ))}
            </address>
          ) : (
            <p className="text-sm text-muted-foreground">No address on this order.</p>
          )}
        </div>
      )}
    </Card>
  )
}

function Payment({ order }: { order: OrderDetail }) {
  const p = order.payment
  return (
    <Card title="Payment" icon={<CreditCard />} action={<PaymentText state={order.payment_state} />}>
      {!p ? (
        <p className="text-sm text-muted-foreground">
          {order.paid_at ? `Marked paid ${fmt(order.paid_at)}. No Stripe payment is linked to this order.` : "Not paid yet."}
        </p>
      ) : (
        <dl className="space-y-2 text-sm">
          <Row label="Charged" value={money(p.amount)} />
          <Row label="Paid" value={fmt(p.paid_at) || "—"} />
          <Row label="Paid through" value={p.source === "winning bid" ? "Winning bid (saved card)" : "Checkout"} />
          {p.stripe_payment_intent && (
            <div>
              <dt className="text-muted-foreground">Stripe payment</dt>
              <dd className="mt-0.5 flex items-center gap-2">
                <code className="min-w-0 truncate rounded bg-muted px-1.5 py-0.5 text-xs">{p.stripe_payment_intent}</code>
                {p.dashboard_url && (
                  <a href={p.dashboard_url} target="_blank" rel="noreferrer" className="shrink-0 text-primary" aria-label="Open in Stripe">
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </dd>
            </div>
          )}
        </dl>
      )}
      {order.refunds.length > 0 && (
        <div className="mt-4 border-t pt-4">
          <p className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Refunds</p>
          <ul className="space-y-2 text-sm">
            {order.refunds.map((r) => (
              <li key={r.request_id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="font-medium">{r.type}</span>
                  <span className="block text-xs text-muted-foreground">
                    {r.refunded_at ? fmt(r.refunded_at) : r.status}
                    {r.stripe_refund_id && ` · ${r.stripe_refund_id}`}
                  </span>
                </span>
                <span className="font-semibold text-success-ink tabular-nums">−{money(r.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function Notes({ orderId }: { orderId: number }) {
  const key = [...ORDERS_KEY, "notes", String(orderId)]
  const notes = useQuery({ queryKey: key, queryFn: ({ signal }) => listNotes(orderId, signal) })
  const canEdit = useCan(P.updateOrder)
  const me = useAdminAuthStore((s) => s.user?.id)
  const [body, setBody] = useState("")
  const add = useAdminMutation((text: string) => addNote(orderId, text), { invalidate: [key, [...ORDERS_KEY, "timeline", String(orderId)]], onSuccess: () => setBody("") })
  const remove = useAdminMutation((id: number) => deleteNote(id), { invalidate: [key] })
  return (
    <Card title="Staff notes" icon={<NotebookPen />}>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">Only staff see these.</p>
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (body.trim()) add.mutate(body.trim())
          }}
          className="mb-4"
        >
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Called the customer, parcel left at the depot…" aria-label="New note" rows={3} className="rounded-xl" />
          <div className="mt-2 flex justify-end">
            <Button type="submit" size="lg" disabled={!body.trim() || add.isPending}>
              {add.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />} Add note
            </Button>
          </div>
        </form>
      )}
      {notes.data?.length ? (
        <ul className="space-y-3">
          {notes.data.map((n) => (
            <li key={n.id} className="group rounded-xl bg-muted/50 px-3 py-2.5">
              <p className="text-sm whitespace-pre-wrap">{n.body}</p>
              <p className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {n.created_by ?? "Staff"} · {fmt(n.created_at)}
                </span>
                {canEdit && n.created_by_id === me && (
                  <button
                    type="button"
                    onClick={() => remove.mutate(n.id)}
                    className="rounded p-0.5 opacity-60 hover:text-error hover:opacity-100 focus-visible:opacity-100"
                    aria-label="Remove this note"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        !notes.isPending && <p className="text-sm text-muted-foreground">No notes yet.</p>
      )}
    </Card>
  )
}

type Entry = { key: string; at: string; title: string; text: string; who: string; kind: "event" | "email" | "problem" }

function Timeline({ orderId }: { orderId: number }) {
  const timeline = useQuery({ queryKey: [...ORDERS_KEY, "timeline", String(orderId)], queryFn: ({ signal }) => getTimeline(orderId, signal) })
  const [all, setAll] = useState(false)
  const entries: Entry[] = [
    ...(timeline.data?.events ?? []).map<Entry>((e) => ({
      key: `e${e.id}`,
      at: e.created_at,
      title: e.action_label,
      text: e.message,
      who: e.actor_type === "system" ? "Automatic" : e.actor_repr,
      kind: "event",
    })),
    ...(timeline.data?.emails ?? [])
      .filter((m) => m.sent_at || m.problem?.at)
      .map<Entry>((m) => ({
        key: `m${m.message_id}`,
        at: (m.sent_at ?? m.problem?.at)!,
        title: m.problem ? `Email not delivered: ${m.name || m.subject}` : `Email sent: ${m.name || m.subject}`,
        text: m.problem ? m.problem.reason || m.problem.event : m.opened_at ? `Opened ${fmt(m.opened_at)}` : m.delivered_at ? "Delivered" : "Sent",
        who: "",
        kind: m.problem ? "problem" : "email",
      })),
  ].sort((a, b) => parseApiDate(b.at).getTime() - parseApiDate(a.at).getTime())
  const shown = all ? entries : entries.slice(0, 8)
  return (
    <Card title="Timeline" icon={<History />}>
      {timeline.isPending ? (
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
      ) : !entries.length ? (
        <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
      ) : (
        <ol className="relative space-y-4 border-l pl-5">
          {shown.map((e) => (
            <li key={e.key} className="relative">
              <span
                className={cn(
                  "absolute top-0.5 -left-[29px] grid size-4.5 place-items-center rounded-full ring-4 ring-card",
                  e.kind === "event" ? "bg-primary/15 text-primary" : e.kind === "email" ? "bg-info/15 text-info" : "bg-error/15 text-error",
                )}
                aria-hidden
              >
                {e.kind === "event" ? <span className="size-1.5 rounded-full bg-current" /> : <MailCheck className="size-2.5" />}
              </span>
              <p className="text-sm font-medium">{e.title}</p>
              {e.text && <p className="text-sm text-muted-foreground">{e.text}</p>}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {fmt(e.at)}
                {e.who && ` · ${e.who}`}
              </p>
            </li>
          ))}
        </ol>
      )}
      {entries.length > 8 && (
        <button type="button" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline" onClick={() => setAll((v) => !v)}>
          {all ? "Show less" : `Show all ${entries.length}`} <ChevronDown className={cn("size-4 transition-transform", all && "rotate-180")} aria-hidden />
        </button>
      )}
    </Card>
  )
}

function StatusDialog({ order, options, initial, onClose }: { order: OrderDetail; options: OrderStatus[]; initial: OrderStatus | null; onClose: () => void }) {
  const services = order.contents === "Services"
  const [status, setStatus] = useState<OrderStatus>(initial && options.includes(initial) ? initial : options[0])
  const [note, setNote] = useState("")
  const [tracking, setTracking] = useState(order.tracking_number ?? "")
  const save = useAdminMutation(
    () => updateOrder(order.id, { status, ...(note.trim() ? { notes: note.trim() } : {}), ...(status === "Shipped" && tracking.trim() ? { tracking_number: tracking.trim() } : {}) }),
    { invalidate: [ORDERS_KEY], onSuccess: onClose },
  )
  const label = (s: OrderStatus) => orderStatusText(s, services ? SERVICE_LABELS[s] : undefined)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change the status of {order.order_number}</DialogTitle>
          <DialogDescription>The customer gets an email about the change. Orders only move forward.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-2" role="radiogroup" aria-label="New status">
            {options.map((s) => (
              <label
                key={s}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors",
                  status === s ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50",
                )}
              >
                <input type="radio" name="status" className="accent-primary" checked={status === s} onChange={() => setStatus(s)} />
                <OrderStatusPill status={s} label={label(s)} />
              </label>
            ))}
          </div>
          {status === "Shipped" && !order.shipments.some((s) => s.status === "purchased") && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Tracking number (optional)</span>
              <input value={tracking} onChange={(e) => setTracking(e.target.value)} className="h-10 w-full rounded-xl border bg-card px-3 font-mono text-sm" />
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Message in the email (optional)</span>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="rounded-xl" placeholder={services ? "We'll send the first draft by Friday." : "Packed with care, thanks for your order."} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancel
          </Button>
          <Button size="lg" disabled={save.isPending} onClick={() => save.mutate(undefined)}>
            {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />} Mark as {label(status)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CancelDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const [fault, setFault] = useState<Fault>("Store")
  const [partial, setPartial] = useState(false)
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const paid = Number(order.payment?.amount ?? order.total_amount)
  const tooMuch = partial && Number(amount) > paid
  const cancel = useAdminMutation(() => cancelOrder(order.id, { fault, refund_amount: partial ? amount : null, note: note.trim() }), { invalidate: [ORDERS_KEY], onSuccess: onClose })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel and refund {order.order_number}?</DialogTitle>
          <DialogDescription>
            The money goes back to the customer's card through Stripe ({money(paid)} was paid) and they get an email. This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">Why is it cancelled?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["Store", "Our side", "Out of stock, damaged…"],
                  ["Customer", "Customer asked", "Handling fee kept"],
                ] as const
              ).map(([v, title, hint]) => (
                <label key={v} className={cn("cursor-pointer rounded-xl border px-3 py-2.5 text-sm", fault === v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50")}>
                  <input type="radio" name="fault" className="sr-only" checked={fault === v} onChange={() => setFault(v)} />
                  <span className="block font-semibold">{title}</span>
                  <span className="text-xs text-muted-foreground">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">Refund</legend>
            <div className="flex gap-1 rounded-xl bg-muted p-1 text-sm">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => setPartial(v)}
                  className={cn("h-8 flex-1 rounded-lg font-medium", partial === v ? "bg-card shadow-sm" : "text-muted-foreground")}
                  aria-pressed={partial === v}
                >
                  {v ? "Part of it" : "Full refund"}
                </button>
              ))}
            </div>
            {partial ? (
              <label className="mt-2 block">
                <span className="sr-only">Amount to refund</span>
                <span className="relative block">
                  <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                  <input
                    type="number"
                    min="0.01"
                    max={paid}
                    step="0.01"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={cn("h-10 w-full rounded-xl border bg-card pr-3 pl-7 text-sm tabular-nums", tooMuch && "border-error")}
                    aria-invalid={tooMuch}
                  />
                </span>
                {tooMuch && <span className="mt-1 block text-xs text-error">That's more than the {money(paid)} paid.</span>}
              </label>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                {fault === "Store" ? "Everything paid, shipping included." : "What was paid, less the handling fee from the return rules."}
              </p>
            )}
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Note (optional, kept on the request)</span>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="rounded-xl" />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onClose}>
            Keep the order
          </Button>
          <Button variant="destructive" size="lg" data-guide={G.cancelConfirm} disabled={cancel.isPending || (partial && (!(Number(amount) > 0) || tooMuch))} onClick={() => cancel.mutate(undefined)}>
            {cancel.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />} Cancel and refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
