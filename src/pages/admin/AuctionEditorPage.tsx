import { useId, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
import { ArrowLeft, BarChart3, CalendarClock, Gavel, ImagePlus, Loader2, Lock, Radio, Scale, Text } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AccessDenied } from "@/components/admin/PermissionGate"
import { RichTextEditor } from "@/components/admin/RichTextEditor"
import { AuctionStagePill } from "@/components/admin/auctions/AuctionPills"
import { BidRulePicker } from "@/components/admin/auctions/BidRulePicker"
import { LotsEditor } from "@/components/admin/auctions/LotsEditor"
import { FieldShell, TextField, inputClass } from "@/components/checkout/Fields"
import { PageFallback } from "@/components/layout/PageFallback"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { lotError, toDraftLot, toLotInput, type DraftLot } from "@/lib/admin/auction-lots"
import { AUCTIONS_KEY, getAuctionLots, removeAuctionLot, saveAuction, saveAuctionLots, type AuctionRow, type BidRule } from "@/lib/admin/auctions"
import { PRODUCTS_KEY } from "@/lib/admin/catalogue"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { dateToStore, formatLocal, formatStore, runLength, storeToDate, visitorIsElsewhere } from "@/lib/admin/store-time"
import { formatPrice } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

type Loaded = { auction: AuctionRow | null; editable: boolean; lots: DraftLot[] }

/** /admin/auctions/new and /admin/auctions/:id: details, schedule, bid rule and products (the API calls them lots). */
export default function AuctionEditorPage() {
  const { auctionId } = useParams()
  /** Coins picked on the Coins page for a new auction */
  const picked = (useLocation().state as { lots?: DraftLot[] } | null)?.lots
  const id = auctionId && /^\d+$/.test(auctionId) ? Number(auctionId) : null
  const canRead = useCan(P.readAuction)
  const data = useQuery({
    queryKey: [...AUCTIONS_KEY, "lots", id],
    queryFn: ({ signal }) => getAuctionLots(id!, signal),
    enabled: id !== null,
  })
  usePageMeta({ title: id ? (data.data?.auction.title ?? "Auction") : "New auction", noindex: true })

  if (!canRead) return <AccessDenied />
  if (id === null) return <AuctionForm key="new" loaded={{ auction: null, editable: true, lots: picked ?? [] }} />
  if (data.isLoading) return <PageFallback />
  if (!data.data)
    return (
      <div className="rounded-2xl border bg-card p-10 text-center">
        <p className="font-semibold">This auction couldn't be loaded</p>
        <p className="mt-1 text-sm text-muted-foreground">{errorMessage(data.error) || "It may have been deleted."}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/admin/auctions">Back to auctions</Link>
        </Button>
      </div>
    )
  const loaded = { auction: data.data.auction, editable: data.data.editable, lots: data.data.lots.map(toDraftLot) }
  return <AuctionForm key={`${id}-${data.dataUpdatedAt}`} loaded={loaded} />
}

function defaultWindow() {
  const tomorrow = dateToStore(new Date(Date.now() + 86_400_000)).date
  const start = storeToDate(tomorrow, "10:00")!
  const end = dateToStore(new Date(start.getTime() + 7 * 86_400_000))
  return { startDate: tomorrow, startTime: "10:00", endDate: end.date, endTime: "10:00" }
}

function AuctionForm({ loaded }: { loaded: Loaded }) {
  const { auction, editable } = loaded
  const navigate = useNavigate()
  const client = useQueryClient()
  const canSave = useCan(auction ? P.updateAuction : P.createAuction)
  const isNew = !auction
  const status = auction?.status ?? "Draft"
  const unstarted = status === "Draft" || status === "Scheduled"
  // A live auction's products are locked; one can still be taken out, and the server says first what that does
  const takeOut = useForceDelete({ run: ([product], force) => removeAuctionLot(auction?.id ?? 0, product, force), noun: { one: "product", many: "products" }, invalidate: [AUCTIONS_KEY, PRODUCTS_KEY] })
  const [window0] = useState(defaultWindow)

  const [title, setTitle] = useState(auction?.title ?? "")
  const [description, setDescription] = useState(auction?.description ?? "")
  const [image, setImage] = useState<{ file: File | null; url: string | null }>({ file: null, url: auction?.image ?? null })
  const [startDate, setStartDate] = useState(auction?.start_date ?? window0.startDate)
  const [startTime, setStartTime] = useState(auction?.start_time ?? window0.startTime)
  const [endDate, setEndDate] = useState(auction?.end_date ?? window0.endDate)
  const [endTime, setEndTime] = useState(auction?.end_time ?? window0.endTime)
  const [rule, setRule] = useState<BidRule>(auction?.bid_rule ?? "chart")
  const [step, setStep] = useState(auction?.bid_interval ? String(auction.bid_interval) : "")
  const [target, setTarget] = useState<"Draft" | "Scheduled">(isNew || status === "Scheduled" ? "Scheduled" : "Draft")
  const [lots, setLots] = useState<DraftLot[]>(loaded.lots)
  const [lotsDirty, setLotsDirty] = useState(false)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  const start = storeToDate(startDate, startTime)
  const end = storeToDate(endDate, endTime)
  const errors = {
    title: !title.trim() ? "Give the auction a title" : title.length > 100 ? "Keep the title under 100 characters" : undefined,
    start: !start ? "Pick a start date and time" : undefined,
    end: !end ? "Pick an end date and time" : start && end <= start ? "The end must be after the start" : undefined,
    interval: rule === "fixed" && !(Number(step) >= 1) ? "Enter a step of $1 or more" : undefined,
    lots: lots.some((l) => lotError(l))
      ? "Fix the products marked below"
      : unstarted && target === "Scheduled" && !lots.length
        ? "Add at least one product before you schedule it, or keep it as a draft"
        : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)
  const readOnly = !canSave
  const datesLocked = status === "Ended"

  const save = async () => {
    setTried(true)
    if (invalid) {
      const only = Object.values(errors).filter(Boolean)
      toast.error(only.length === 1 ? only[0] : "Check the highlighted fields")
      return
    }
    setSaving(true)
    try {
      const fields: Record<string, string> = {
        title: title.trim(),
        description,
        bid_rule: rule,
        ...(rule === "fixed" ? { bid_interval: step } : {}),
        ...(datesLocked ? {} : status === "Live" ? { end_date: endDate, end_time: endTime } : { start_date: startDate, start_time: startTime, end_date: endDate, end_time: endTime }),
      }
      let body: FormData | Record<string, unknown> = fields
      if (image.file) {
        const form = new FormData()
        Object.entries(fields).forEach(([k, v]) => form.append(k, v))
        form.append("image", image.file)
        body = form
      }
      const statusParam = unstarted && (isNew || target !== status) ? target : undefined
      const saved = await saveAuction(auction?.id ?? null, body, statusParam)
      const savedId = auction?.id ?? saved.data.id
      if (!image.file && !image.url && auction?.image) await saveAuction(savedId, { image: null })
      if (editable && (lotsDirty || (isNew && lots.length))) await saveAuctionLots(savedId, lots.map(toLotInput))
      toast.success(isNew ? (target === "Scheduled" ? "Auction scheduled" : "Draft saved") : saved.message || "Auction saved")
      await client.invalidateQueries({ queryKey: AUCTIONS_KEY })
      if (isNew) navigate(`/admin/auctions/${savedId}`, { replace: true })
    } catch (e) {
      toast.error(errorMessage(e) || "The auction couldn't be saved")
    } finally {
      setSaving(false)
    }
  }

  const saveLabel = isNew || (unstarted && target !== status) ? (target === "Scheduled" ? "Schedule auction" : isNew ? "Save draft" : "Back to draft") : "Save changes"
  const openingTotal = lots.reduce((s, l) => s + (Number(l.startingBid) || 0), 0)
  const days = start && end && end > start ? (end.getTime() - start.getTime()) / 86_400_000 : 0

  return (
    <div className={cn("space-y-6", !readOnly && "max-lg:pb-36")}>
      <div>
        <Link to="/admin/auctions" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Auctions
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{isNew ? "New auction" : auction.title}</h1>
          {auction && <AuctionStagePill stage={auction.stage} />}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel icon={<Text />} title="Details" text="What bidders see at the top of the auction page.">
            <TextField label="Title" data-guide={G.auctionTitle} value={title} onChange={(e) => setTitle(e.target.value)} error={tried ? errors.title : undefined} disabled={readOnly} placeholder="e.g. Winter Tech Auction" maxLength={100} />
            <div className="space-y-1.5">
              <p className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
                Description <span className="text-xs font-normal text-muted-foreground">Optional</span>
              </p>
              <RichTextEditor label="Description" value={description} onChange={setDescription} placeholder="What's in it, how shipping works, anything bidders should know" minHeight={140} />
            </div>
            <CoverPicker image={image} onChange={setImage} disabled={readOnly} />
          </Panel>

          <Panel icon={<CalendarClock />} title="Schedule" text="Times are in the store's time zone (US Eastern), like the shop shows them.">
            <div className="grid gap-4 sm:grid-cols-2" data-guide={G.auctionDates}>
              <DateTimeField label="Starts" date={startDate} time={startTime} onDate={setStartDate} onTime={setStartTime} error={tried ? errors.start : undefined} disabled={readOnly || !unstarted} moment={start} />
              <DateTimeField label="Ends" date={endDate} time={endTime} onDate={setEndDate} onTime={setEndTime} error={tried ? errors.end : undefined} disabled={readOnly || datesLocked} moment={end} />
            </div>
            {days > 0 && (
              <p className="text-sm text-muted-foreground">
                Runs <span className="font-semibold text-foreground">{runLength(days * 86_400_000)}</span>. Bids are taken from the moment it's scheduled (pre-bids) until it ends.
              </p>
            )}
            {status === "Live" && <Note>It's live, so only the end can move.</Note>}
          </Panel>

          <Panel icon={<Scale />} title="Bidding" text="How much each new bid must beat the current one by. A product can override this.">
            <BidRulePicker rule={rule} interval={step} onRule={setRule} onInterval={setStep} intervalError={tried ? errors.interval : undefined} disabled={readOnly} />
          </Panel>

          <Panel icon={<Gavel />} title="Products in this auction" text={editable ? "In the order bidders see them." : "They're locked once the auction has started."}>
            {!editable && <Note icon={<Lock />}>The auction has started, so products, starting bids and lowest prices stay as they are. You can still take a product out: you'll see what happens to its bids first.</Note>}
            <LotsEditor
              lots={lots}
              onChange={(next) => {
                setLots(next)
                setLotsDirty(true)
              }}
              editable={editable && !readOnly}
              showErrors={tried}
              onTakeOut={auction && status === "Live" && canSave ? (lot) => void takeOut.start([lot.product.id]).catch(() => undefined) : undefined}
            />
            {takeOut.dialog}
            {tried && errors.lots && (
              <p role="alert" className="text-[0.8rem] text-destructive">
                {errors.lots}
              </p>
            )}
          </Panel>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            {unstarted && !readOnly && (
              <fieldset className="space-y-2 max-lg:hidden" data-guide={G.auctionWhen}>
                <legend className="mb-2 text-sm font-semibold">When it's saved</legend>
                {(
                  [
                    ["Draft", "Keep as a draft", "Hidden from the shop, doesn't hold the calendar."],
                    ["Scheduled", "Schedule it", "Shows as upcoming and goes live by itself at the start time."],
                  ] as const
                ).map(([value, label, hint]) => (
                  <label key={value} className={cn("flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors", target === value ? "border-primary bg-secondary/60" : "hover:border-primary/40")}>
                    <input type="radio" name="auction-status" value={value} checked={target === value} onChange={() => setTarget(value)} className="mt-1 accent-primary" />
                    <span>
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-xs text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <dl className={cn("space-y-2.5 text-sm", unstarted && !readOnly && "lg:mt-5 lg:border-t lg:pt-4")}>
              <Fact label="Products">{lots.length}</Fact>
              <Fact label="Opening bids">{formatPrice(openingTotal)}</Fact>
              <Fact label="Starts">{start ? formatStore(start) : "Not set"}</Fact>
              <Fact label="Ends">{end ? formatStore(end) : "Not set"}</Fact>
              {auction && <Fact label="Bids so far">{auction.total_bids}</Fact>}
            </dl>
            {!readOnly && (
              <Button size="xl" variant="gradient" className="mt-5 w-full max-lg:hidden" data-guide={G.auctionSave} onClick={save} disabled={saving}>
                {saving && <Loader2 className="animate-spin" data-icon="inline-start" />}
                {saveLabel}
              </Button>
            )}
            {tried && invalid && <p className="mt-2 text-center text-[0.8rem] text-destructive max-lg:hidden">Some fields need attention.</p>}
          </div>
          {auction?.status === "Live" && (
            <Button asChild variant="outline" className="w-full">
              <Link to="/admin/live">
                <Radio data-icon="inline-start" /> Open live view
              </Link>
            </Button>
          )}
          {auction?.status === "Ended" && (
            <Button asChild variant="outline" className="w-full">
              <Link to={`/admin/auctions/${auction.id}/results`}>
                <BarChart3 data-icon="inline-start" /> Results
              </Link>
            </Button>
          )}
        </aside>
      </div>

      {/* Phones: the choice and the save button stay in reach, right above the menu bar */}
      {!readOnly && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur-xl lg:hidden">
          <div className="mx-auto max-w-xl space-y-2.5">
            {unstarted && (
              <div role="radiogroup" aria-label="When it's saved" data-guide={G.auctionWhen} className="grid grid-cols-2 rounded-xl bg-muted p-1">
                {(
                  [
                    ["Scheduled", "Schedule it"],
                    ["Draft", "Keep as a draft"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={target === value}
                    onClick={() => setTarget(value)}
                    className={cn("min-h-11 rounded-lg text-sm font-semibold text-muted-foreground", target === value && "bg-card text-foreground shadow-sm")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
                {!unstarted ? (
                  end && `${status === "Ended" ? "Ended" : "Ends"} ${formatStore(end)}`
                ) : target === "Draft" ? (
                  "Hidden from the shop until you schedule it"
                ) : (
                  <>
                    Goes live <span className="font-semibold text-foreground">{start ? formatStore(start) : "when you pick a start"}</span>
                  </>
                )}
              </p>
              <Button size="xl" variant="gradient" data-guide={G.auctionSave} onClick={save} disabled={saving}>
                {saving && <Loader2 className="animate-spin" data-icon="inline-start" />}
                {saveLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Panel({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card shadow-soft">
      <header className="flex items-start gap-3 border-b px-5 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary [&>svg]:size-[18px]" aria-hidden>
          {icon}
        </span>
        <div>
          <h2 className="font-heading font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  )
}

function Note({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      {children}
    </p>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  )
}

function DateTimeField({
  label,
  date,
  time,
  onDate,
  onTime,
  error,
  disabled,
  moment,
}: {
  label: string
  date: string
  time: string
  onDate: (v: string) => void
  onTime: (v: string) => void
  error?: string
  disabled?: boolean
  moment: Date | null
}) {
  return (
    <FieldShell label={`${label} (ET)`} error={error} hint={moment && visitorIsElsewhere() ? `${formatLocal(moment)} your time` : undefined}>
      {({ id, describedBy, invalid }) => (
        <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-2">
          <input id={id} type="date" value={date} onChange={(e) => onDate(e.target.value)} disabled={disabled} aria-invalid={invalid} aria-describedby={describedBy} className={cn(inputClass, "disabled:bg-muted/50")} />
          <input type="time" value={time} onChange={(e) => onTime(e.target.value)} disabled={disabled} aria-label={`${label} time`} aria-invalid={invalid} className={cn(inputClass, "disabled:bg-muted/50")} />
        </div>
      )}
    </FieldShell>
  )
}

function CoverPicker({ image, onChange, disabled }: { image: { file: File | null; url: string | null }; onChange: (v: { file: File | null; url: string | null }) => void; disabled?: boolean }) {
  const inputId = useId()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <p className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
        Cover image <span className="text-xs font-normal text-muted-foreground">Optional</span>
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid aspect-[16/9] w-48 place-items-center overflow-hidden rounded-xl border bg-muted">
          {image.url ? <img src={image.url} alt="Cover preview" className="size-full object-cover" /> : <ImagePlus className="size-6 text-muted-foreground" aria-hidden />}
        </div>
        {!disabled && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => ref.current?.click()}>
              {image.url ? "Replace" : "Upload"}
            </Button>
            {image.url && (
              <Button variant="ghost" size="sm" onClick={() => onChange({ file: null, url: null })}>
                Remove
              </Button>
            )}
            <input
              ref={ref}
              id={inputId}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Cover image"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onChange({ file, url: URL.createObjectURL(file) })
                e.target.value = ""
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
