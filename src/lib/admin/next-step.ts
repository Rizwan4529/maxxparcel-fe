import { TRACKING_LABELS, type OrderContents, type OrderStatus, type PaymentState } from "@/lib/admin/orders"

/** What an order needs next, in plain words: the box on top of the order page and the line on the order cards. */

export type NextStepOrder = {
  status: OrderStatus
  contents: OrderContents
  payment_state: PaymentState
  request: { id: number; type: string; status: string } | null
  /** A shipping label is bought (and not voided) */
  hasLabel: boolean
  tracking_number: string | null
  tracking_status: string | null
}

export type NextStepAction =
  /** Opens the customer's request */
  | { kind: "request"; label: string; requestId: number }
  /** Goes to Shipping, where the label is bought */
  | { kind: "label"; label: string }
  /** Opens the tracking number field */
  | { kind: "tracking"; label: string }
  /** Opens Change status with this status chosen */
  | { kind: "status"; label: string; status: OrderStatus }

export type NextStep = {
  /** "do" needs someone, "wait" is on somebody else, "done" is finished */
  tone: "do" | "wait" | "done"
  text: string
  /** A second line */
  note?: string
  /** The few words on the order card */
  short: string
  action?: NextStepAction
}

export type NextStepAbility = {
  /** May change orders */
  canEdit: boolean
  /** May buy shipping labels */
  canLabel: boolean
  /** Shippo is connected and the ship-from address is filled in */
  labelsReady: boolean
}

const PROBLEM = new Set(["FAILURE", "RETURNED"])

export function nextStep(order: NextStepOrder, able: NextStepAbility): NextStep {
  const step = rawStep(order, able)
  return able.canEdit || (step.action?.kind === "label" && able.canLabel) ? step : { ...step, action: undefined }
}

function rawStep(o: NextStepOrder, { canLabel, labelsReady }: NextStepAbility): NextStep {
  if (o.status === "Cancelled" || o.status === "Returned") return { tone: "done", text: "Finished. Nothing to do.", short: "Nothing to do" }

  // An open request comes first: nothing should be sent while the customer is asking for their money back
  if (o.request?.status === "Pending")
    return o.request.type === "Return"
      ? { tone: "do", text: "The customer asked to return this.", short: "Wants to return it: decide", action: { kind: "request", label: "Decide now", requestId: o.request.id } }
      : { tone: "do", text: "The customer asked to cancel.", note: "Don't send anything until you've decided.", short: "Wants to cancel: decide", action: { kind: "request", label: "Decide now", requestId: o.request.id } }
  if (o.request?.status === "Approved")
    return {
      tone: "wait",
      text: "Waiting for the item to come back.",
      note: "When it arrives, open the return and refund it.",
      short: "Waiting for the return",
      action: { kind: "request", label: "Open the return", requestId: o.request.id },
    }

  if (o.status === "Delivered") return { tone: "done", text: "Finished. Nothing to do.", short: "Nothing to do" }

  if (o.status === "Shipped") {
    const tracking = o.tracking_status ? (TRACKING_LABELS[o.tracking_status] ?? o.tracking_status) : null
    if (o.tracking_status && PROBLEM.has(o.tracking_status))
      return { tone: "do", text: `${tracking}. Look at the carrier's page under Shipping.`, short: tracking ?? "Delivery problem" }
    return {
      tone: "wait",
      text: "On its way. Nothing to do.",
      note: [tracking && `Tracking: ${tracking}.`, o.contents === "Mixed" && "The service in this order still has to be done."].filter(Boolean).join(" ") || undefined,
      short: tracking ? `On its way: ${tracking.toLowerCase()}` : "On its way",
    }
  }

  // Not sent yet: Pending or Processing
  if (o.payment_state === "Refunded") return { tone: "done", text: "The money was sent back. Don't send anything.", short: "Refunded, don't send" }
  if (o.payment_state === "Unpaid" && o.status === "Pending") return { tone: "wait", text: "Not paid yet. Don't send anything until it's paid.", short: "Wait for the payment" }
  // Moved on by hand without a card payment
  const paid = o.payment_state === "Unpaid" ? "No card payment was recorded, so make sure you were paid." : "Paid."

  if (o.contents === "Services")
    return {
      tone: "do",
      text: `${paid} Start the work, and mark it completed when it's delivered.`,
      short: "Start the work",
      action: { kind: "status", label: "Mark as completed", status: "Delivered" },
    }

  const note = o.contents === "Mixed" ? "The service in this order still has to be done too." : undefined
  if (o.hasLabel || o.tracking_number)
    return {
      tone: "do",
      text: "The tracking number is saved. Mark the order as shipped so the customer gets it.",
      note,
      short: "Mark it as shipped",
      action: { kind: "status", label: "Mark as shipped", status: "Shipped" },
    }
  if (canLabel && labelsReady && o.status === "Processing" && o.payment_state !== "Unpaid")
    return { tone: "do", text: `${paid} Pack it, then get the shipping label.`, note, short: "Pack it and ship it", action: { kind: "label", label: "Get the label" } }
  return {
    tone: "do",
    text: `${paid} Pack it, buy postage, then add the tracking number.`,
    note,
    short: "Pack it and ship it",
    action: { kind: "tracking", label: "Add tracking number" },
  }
}
