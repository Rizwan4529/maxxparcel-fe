import { useState, type FormEvent, type ReactNode } from "react"
import { Check, CircleDot, Loader2, MessageSquareWarning, PackageCheck, RotateCcw, Undo2, X } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { OrderRequestDialog } from "@/components/account/OrderRequestDialog"
import type { Order } from "@/stores/orders"
import { addReturnTracking, type OrderRequest } from "@/lib/account"
import { errorMessage } from "@/lib/api"
import { formatPrice, parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const fmt = (value: string | null | undefined) => (value ? dateFmt.format(parseApiDate(value)) : "")

/** Cancellation / return on a paid order: ask for one, or follow the one already sent. */
export function OrderRequestPanel({ order, reload }: { order: Order; reload: () => void }) {
  const [open, setOpen] = useState(false)
  const options = order.requestOptions

  if (order.request) return <RequestStatus request={order.request} reload={reload} />
  if (!options || !order.paidAt) return null

  if (!options.available) {
    return options.message ? (
      <p className="flex items-start gap-2 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
        <RotateCcw className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {options.message}
      </p>
    ) : null
  }

  const isReturn = options.type === "Return"
  return (
    <section
      aria-labelledby="request-title"
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-3xl border bg-card p-5 shadow-soft sm:flex sm:p-6"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
        {isReturn ? <Undo2 className="size-5" aria-hidden /> : <X className="size-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="request-title" className="text-lg">
          {isReturn ? "Something not right?" : options.services_only ? "Changed your plans?" : "Need to cancel?"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {isReturn
            ? `You can ask for a return until ${fmt(options.deadline)}.`
            : options.services_only
              ? "You can cancel until we start the work."
              : "You can ask to cancel until your order ships."}
        </p>
      </div>
      <Button variant="outline" size="xl" className="col-span-2 w-full bg-card sm:w-auto" onClick={() => setOpen(true)}>
        {isReturn ? "Request a return" : "Request a cancellation"}
      </Button>
      <OrderRequestDialog open={open} onOpenChange={setOpen} order={order} options={options} onSent={reload} />
    </section>
  )
}

type Step = { label: string; detail?: string; state: "done" | "current" | "todo" | "failed" }

function steps(r: OrderRequest): Step[] {
  const isReturn = r.type === "Return"
  const decided = r.status !== "Pending"
  const rejected = r.status === "Rejected"
  const closed = r.status === "Closed"
  const refunded = r.status === "Refunded" || Boolean(r.refunded_at)
  const list: Step[] = [{ label: "Request sent", detail: fmt(r.created_at), state: "done" }]
  list.push(
    rejected
      ? { label: "Declined", detail: fmt(r.decided_at), state: "failed" }
      : { label: decided ? "Approved" : "Being reviewed", detail: decided ? fmt(r.decided_at) : "Usually within 1 to 2 business days", state: decided ? "done" : "current" },
  )
  if (rejected) return list
  if (isReturn) {
    list.push({
      label: r.return_tracking_number ? "Sent back" : "Send it back",
      detail: r.return_tracking_number ? `Tracking ${r.return_tracking_number}` : r.return_deadline ? `By ${fmt(r.return_deadline)}` : undefined,
      state: r.return_tracking_number ? "done" : closed ? "failed" : decided ? "current" : "todo",
    })
    list.push({ label: "Received", detail: fmt(r.received_at), state: r.received_at ? "done" : r.return_tracking_number ? "current" : "todo" })
  }
  list.push({
    label: refunded ? "Refunded" : "Refund",
    detail: refunded && r.refund_amount ? `${formatPrice(Number(r.refund_amount))} on ${fmt(r.refunded_at)}` : undefined,
    state: refunded ? "done" : "todo",
  })
  return list
}

function RequestStatus({ request: r, reload }: { request: OrderRequest; reload: () => void }) {
  const isReturn = r.type === "Return"
  const needsTracking = isReturn && r.status === "Approved" && !r.return_tracking_number

  return (
    <section aria-labelledby="request-status-title" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="request-status-title" className="text-lg">
            {isReturn ? "Your return" : "Your cancellation request"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {r.reason_label}, sent {fmt(r.created_at)}
          </p>
        </div>
        <StatusPill status={r.status} />
      </div>

      <ol className="mt-6 grid gap-4 sm:grid-flow-col sm:auto-cols-fr sm:gap-2">
        {steps(r).map((s, i, all) => (
          <li key={s.label} className="relative flex gap-3 sm:flex-col sm:gap-2">
            {i < all.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-8 left-[15px] h-[calc(100%-8px)] w-0.5 sm:top-[15px] sm:left-8 sm:h-0.5 sm:w-[calc(100%-24px)]",
                  s.state === "done" ? "bg-primary" : "bg-border",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2",
                s.state === "done" && "border-primary bg-primary text-primary-foreground",
                s.state === "current" && "border-primary bg-card text-primary",
                s.state === "todo" && "border-border bg-card text-muted-foreground",
                s.state === "failed" && "border-destructive bg-destructive text-white",
              )}
              aria-hidden
            >
              {s.state === "done" ? <Check className="size-4" /> : s.state === "failed" ? <X className="size-4" /> : <CircleDot className="size-3.5" />}
            </span>
            <span className="min-w-0">
              <span className={cn("block text-sm font-semibold", s.state === "todo" && "text-muted-foreground")}>{s.label}</span>
              {s.detail && <span className="block text-xs text-muted-foreground">{s.detail}</span>}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-6 space-y-3">
        <Note title="Your message">{r.message}</Note>
        {r.images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {r.images.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" className="size-16 overflow-hidden rounded-xl border bg-muted">
                <img src={src} alt={`Your photo ${i + 1}`} className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
        {r.status === "Rejected" && r.rejection_reason && (
          <Note title="Our reply" icon={<MessageSquareWarning className="size-4 text-destructive" aria-hidden />}>
            {r.rejection_reason}
          </Note>
        )}
        {r.status === "Closed" && (
          <Note title="Closed">We didn't receive the return in time, so this request was closed. Contact us if you already sent it.</Note>
        )}
        {needsTracking && (
          <>
            {r.return_address && (
              <Note title="Send it to" icon={<PackageCheck className="size-4 text-primary" aria-hidden />}>
                <span className="whitespace-pre-line">{r.return_address}</span>
              </Note>
            )}
            {r.expected_refund && (
              <p className="text-sm text-muted-foreground">
                Once it's back and checked, we refund {formatPrice(Number(r.expected_refund.amount))} to your card.
              </p>
            )}
            <TrackingForm requestId={r.id} storeFault={r.fault === "Store"} onSaved={reload} />
          </>
        )}
        {r.refund_status && r.refund_status !== "succeeded" && r.status === "Refunded" && (
          <p className="text-sm text-muted-foreground">Refund status: {r.refund_status}. It can take 5 to 10 days to show on your statement.</p>
        )}
      </div>
    </section>
  )
}

function StatusPill({ status }: { status: string }) {
  const tone: Record<string, string> = {
    Pending: "bg-info/10 text-info-ink",
    Approved: "bg-secondary text-primary",
    Refunded: "bg-success/10 text-success-ink",
    Rejected: "bg-destructive/10 text-destructive",
    Closed: "bg-muted text-muted-foreground",
  }
  const label: Record<string, string> = { Pending: "In review" }
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", tone[status] ?? "bg-muted")}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label[status] ?? status}
    </span>
  )
}

function Note({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-muted/60 px-4 py-3 text-sm">
      <p className="flex items-center gap-1.5 font-semibold">
        {icon} {title}
      </p>
      <p className="mt-0.5 text-muted-foreground">{children}</p>
    </div>
  )
}

function TrackingForm({ requestId, storeFault, onSaved }: { requestId: number; storeFault: boolean; onSaved: () => void }) {
  const [tracking, setTracking] = useState("")
  const [postage, setPostage] = useState("")
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (tracking.trim().length < 6) return setError("Enter the tracking number from your receipt.")
    setError(undefined)
    setSaving(true)
    try {
      const { message } = await addReturnTracking(requestId, tracking.trim(), storeFault ? postage.trim() : undefined)
      toast.success(message || "Thanks, we'll watch for it")
      onSaved()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className={cn("grid gap-3", storeFault && "sm:grid-cols-2")}>
        <TextField label="Return tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} error={error} autoComplete="off" />
        {storeFault && (
          <TextField
            label="Postage you paid"
            optional
            inputMode="decimal"
            value={postage}
            onChange={(e) => setPostage(e.target.value.replace(/[^\d.]/g, ""))}
            hint="We pay it back with the refund."
          />
        )}
      </div>
      <Button type="submit" size="xl" disabled={saving}>
        {saving && <Loader2 className="animate-spin" data-icon="inline-start" />} I've sent it
      </Button>
    </form>
  )
}
