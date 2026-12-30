import { toast as sonner, type ExternalToast } from "sonner"
import { BellRing, Info } from "lucide-react"
import { ToastIcon } from "@/components/ui/sonner"

/**
 * The one toast every screen uses: Sonner's API with the store's timings. Errors stay longer (8 s),
 * warnings 6 s, everything else 4 s (set on the Toaster); loading toasts stay until they're updated.
 * The look lives in components/ui/sonner.tsx and the `.mxp-toast` rules in index.css: screens never
 * set their own colours.
 */
type Message = Parameters<typeof sonner>[0]

const ERROR_MS = 8000
const WARNING_MS = 6000
const NOTIFICATION_MS = 6000

/**
 * "What happened. Why, or what to do": a one-string message (most come from the API) is shown as a
 * title and a description. The first sentence is the title, the rest the description.
 */
export function splitMessage(message: Message, data?: ExternalToast): [Message, ExternalToast | undefined] {
  if (typeof message !== "string" || data?.description) return [message, data]
  const match = /^(.{4,}?[^.\s][.!?])\s+(?=["“$0-9A-Z])([\s\S]+)$/.exec(message.trim())
  if (!match) return [message, data]
  return [match[1].replace(/\.$/, ""), { ...data, description: match[2] }]
}

type Show = (message: Message, data?: ExternalToast) => string | number

/** Wraps a Sonner call so its message is split into title and description first */
const split = (show: Show, extra?: ExternalToast): Show => (message, data) => {
  const [title, rest] = splitMessage(message, data)
  return show(title, { ...extra, ...rest })
}

export const toast = Object.assign(
  // A plain toast has no status of its own: it reads as information
  split(sonner, { icon: <ToastIcon Icon={Info} /> }),
  sonner,
  {
  success: split(sonner.success),
  info: split(sonner.info),
  error: split(sonner.error, { duration: ERROR_MS }),
  warning: split(sonner.warning, { duration: WARNING_MS }),
  /** A notification that just arrived (title, text and usually a "View" action), in the brand colour */
  notification: (message: Message, data?: ExternalToast) =>
    split(sonner, { duration: NOTIFICATION_MS, icon: <ToastIcon Icon={BellRing} /> })(message, {
      ...data,
      className: ["mxp-toast-notification", data?.className].filter(Boolean).join(" "),
    }),
  },
)
