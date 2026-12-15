import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { AlertCircle, ImagePlus, Info, Loader2, X } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { Order } from "@/stores/orders"
import { createOrderRequest, getReturnPolicy, type RequestOptions, type ReturnPolicy } from "@/lib/account"
import { errorMessage } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const MESSAGE_MIN = 20
const MESSAGE_MAX = 2000

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: Order
  options: RequestOptions
  onSent: () => void
}

/**
 * Ask to cancel a paid order (before it ships or work starts) or to return it (after delivery).
 * Nothing changes until the store reviews it; photos are needed when the problem is the store's.
 */
export function OrderRequestDialog({ open, onOpenChange, ...rest }: Props) {
  const [sending, setSending] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
        {/* Mounted only while open, so every request starts with an empty form */}
        <RequestForm onOpenChange={onOpenChange} sending={sending} setSending={setSending} {...rest} />
      </DialogContent>
    </Dialog>
  )
}

function RequestForm({ onOpenChange, order, options, onSent, setSending, sending }: Omit<Props, "open"> & { sending: boolean; setSending: (v: boolean) => void }) {
  const [policy, setPolicy] = useState<ReturnPolicy | null>(null)
  const [reason, setReason] = useState("")
  const [message, setMessage] = useState("")
  const [photos, setPhotos] = useState<File[]>([])
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState("")

  const isReturn = options.type === "Return"
  const servicesOnly = Boolean(options.services_only)
  const maxImages = policy?.max_images ?? 5
  const maxMb = policy?.max_image_mb ?? 3
  const fee = formatPrice(Number(policy?.return_handling_fee ?? 0))
  const reasons = options.reasons ?? []
  const selected = reasons.find((r) => r.value === reason)
  const photosRequired = Boolean(selected?.photos_required)

  useEffect(() => {
    getReturnPolicy().then(setPolicy).catch(() => null)
  }, [])

  const previews = useMemo(() => photos.map((file) => ({ file, url: URL.createObjectURL(file) })), [photos])
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  const addPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ""
    const tooBig = files.find((f) => f.size > maxMb * 1024 * 1024)
    if (tooBig) return setError(`Each photo must be ${maxMb} MB or smaller (${tooBig.name} is ${(tooBig.size / 1024 / 1024).toFixed(1)} MB).`)
    const notImage = files.find((f) => !f.type.startsWith("image/"))
    if (notImage) return setError(`${notImage.name} isn't a photo.`)
    if (photos.length + files.length > maxImages) return setError(`You can add up to ${maxImages} photos.`)
    setError("")
    setPhotos((current) => [...current, ...files])
  }

  const problem = () => {
    if (!reason) return "Please choose a reason."
    if (message.trim().length < MESSAGE_MIN) return `Please tell us a bit more (at least ${MESSAGE_MIN} characters).`
    if (photosRequired && photos.length === 0) return "Please add at least one photo showing the problem."
    if (!agreed) return "Please confirm you've read the returns policy."
    return ""
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found = problem()
    if (found) return setError(found)
    const form = new FormData()
    form.append("order", order.id)
    form.append("reason", reason)
    form.append("message", message.trim())
    photos.forEach((file) => form.append("images", file))
    setSending(true)
    try {
      const { message: sent } = await createOrderRequest(form)
      toast.success(sent || "Request sent")
      onOpenChange(false)
      onSent()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
        <DialogHeader>
          <DialogTitle className="font-heading text-xl font-extrabold">
            {isReturn ? "Request a return" : servicesOnly ? "Cancel before work starts" : "Request a cancellation"}
          </DialogTitle>
          <DialogDescription>Order {order.number}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="space-y-5">
          <div className="flex gap-3 rounded-2xl bg-secondary/60 p-4 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="space-y-1">
              {isReturn ? (
                <>
                  <p className="font-semibold">Nothing is refunded until we approve it and get the item back.</p>
                  <p className="text-muted-foreground">
                    If we made a mistake we cover the return shipping. Otherwise you send it back at your cost, the original
                    shipping isn't refunded and a {fee} handling fee applies.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold">Your order isn't cancelled yet.</p>
                  <p className="text-muted-foreground">
                    {servicesOnly
                      ? "We'll confirm before any work starts. Once approved, your payment goes back to your card."
                      : `We review every request. If it isn't our mistake, the shipping and a ${fee} handling fee are kept; the rest goes back to your card.`}
                  </p>
                </>
              )}
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">
              Reason <span className="text-destructive">*</span>
            </legend>
            <RadioGroup value={reason} onValueChange={setReason} className="gap-2">
              {reasons.map((r) => (
                <Label
                  key={r.value}
                  htmlFor={`reason-${r.value}`}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-secondary/40"
                >
                  <RadioGroupItem value={r.value} id={`reason-${r.value}`} />
                  <span className="flex-1">{r.label}</span>
                  {r.photos_required && <span className="text-xs text-muted-foreground">Photos needed</span>}
                </Label>
              ))}
            </RadioGroup>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="request-message" className="text-sm font-semibold">
              What happened? <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="request-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))}
              placeholder={isReturn ? "Describe the problem, e.g. what's wrong and when you noticed it." : "Tell us why you'd like to cancel."}
              className="rounded-xl"
            />
            <p className="text-right text-xs text-muted-foreground tabular-nums">
              {message.trim().length}/{MESSAGE_MAX}
            </p>
          </div>

          {!servicesOnly && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">
                Photos {photosRequired ? <span className="text-destructive">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                Up to {maxImages} photos, {maxMb} MB each. Show the item and its packaging.
              </p>
              <div className="flex flex-wrap gap-2">
                {previews.map((p, i) => (
                  <div key={p.url} className="relative size-20 overflow-hidden rounded-xl border bg-muted">
                    <img src={p.url} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((current) => current.filter((_, x) => x !== i))}
                      className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                      aria-label={`Remove photo ${i + 1}`}
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {photos.length < maxImages && (
                  <label className="grid size-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed text-xs text-muted-foreground transition-colors focus-within:border-primary hover:border-primary hover:text-primary">
                    <span className="flex flex-col items-center gap-1">
                      <ImagePlus className="size-5" aria-hidden /> Add photo
                    </span>
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
                  </label>
                )}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5">
            <Checkbox id="request-agree" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5 size-[18px]" />
            <Label htmlFor="request-agree" className="cursor-pointer text-sm leading-snug font-normal text-muted-foreground">
              <span>
                I've read the{" "}
                <Link to="/returns" target="_blank" className="font-semibold text-primary hover:underline">
                  returns and refunds policy
                </Link>
                .
              </span>
            </Label>
          </div>

          {error && (
            <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
            </p>
          )}

          <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end")}>
            <Button type="button" variant="ghost" size="xl" onClick={() => onOpenChange(false)} disabled={sending}>
              Keep my order
            </Button>
            <Button type="submit" size="xl" variant="gradient" disabled={sending}>
              {sending && <Loader2 className="animate-spin" data-icon="inline-start" />} Send request
            </Button>
          </div>
        </form>
    </>
  )
}
