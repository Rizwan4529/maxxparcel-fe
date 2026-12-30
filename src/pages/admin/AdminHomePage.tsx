import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  BarChart3,
  ChevronRight,
  CircleCheckBig,
  CircleHelp,
  Coins,
  Gavel,
  House,
  Mail,
  Megaphone,
  PackageOpen,
  PackagePlus,
  Percent,
  ReceiptText,
  RotateCcw,
  Tag,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useAttention } from "@/hooks/admin/use-admin-nav"
import { usePageMeta } from "@/hooks/use-page-meta"
import type { Attention } from "@/lib/admin/api"
import { G, type GuideTarget } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { hasPermission, useAdminAuthStore, useAdminUser } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"

const TODO: { key: keyof Attention; one: string; many: string; to: string; Icon: LucideIcon }[] = [
  { key: "orders_to_ship", one: "order to ship", many: "orders to ship", to: "/admin/orders?status=Processing&contents=shippable", Icon: Truck },
  { key: "services_to_start", one: "service to start", many: "services to start", to: "/admin/orders?status=Processing&contents=services", Icon: Wrench },
  { key: "requests_open", one: "return or cancellation to decide", many: "returns or cancellations to decide", to: "/admin/requests", Icon: RotateCcw },
  { key: "contact_new", one: "message to answer", many: "messages to answer", to: "/admin/inbox", Icon: Mail },
  { key: "out_of_stock", one: "product out of stock", many: "products out of stock", to: "/admin/products?stock_level=out", Icon: PackageOpen },
]

type Task = { title: string; text: string; Icon: LucideIcon; permission: string; guide: GuideTarget; to?: string }

const TASKS: Task[] = [
  { title: "Add a product", text: "Photos, price, stock", Icon: PackagePlus, permission: P.createProduct, guide: G.homeAddProduct, to: "/admin/products/new" },
  { title: "Add a coin", text: "Sell it now or at auction", Icon: Coins, permission: P.createProduct, guide: G.homeAddCoin, to: "/admin/coins/new" },
  { title: "Change a price or stock", text: "Find it, tap the number", Icon: Tag, permission: P.updateProduct, guide: G.homeEditProduct, to: "/admin/products" },
  { title: "Ship an order", text: "Get the label or add tracking", Icon: Truck, permission: P.updateOrder, guide: G.homeShip, to: "/admin/orders?status=Processing&contents=shippable" },
  // No address: asks first where the refund starts
  { title: "Refund or cancel an order", text: "Send the money back", Icon: ReceiptText, permission: P.updateOrder, guide: G.homeRefund },
  { title: "Start an auction", text: "Pick products and dates", Icon: Gavel, permission: P.createAuction, guide: G.homeAuction, to: "/admin/auctions/new" },
  { title: "Answer a customer", text: "Read and reply to messages", Icon: Mail, permission: P.readContact, guide: G.homeMessages, to: "/admin/inbox" },
  { title: "Make a discount code", text: "Like SAVE10 for 10% off", Icon: Percent, permission: P.createPromo, guide: G.homeDiscount, to: "/admin/promo-codes" },
  { title: "Put a message at the top of the store", text: "A sale, a holiday, news", Icon: Megaphone, permission: P.updateBusiness, guide: G.homeAnnouncement, to: "/admin/pages" },
  { title: "Change the homepage", text: "What's on it, and in which order", Icon: House, permission: P.readBusiness, guide: G.homeHomepage, to: "/admin/settings?tab=homepage" },
  { title: "See my sales", text: "How the store is doing", Icon: BarChart3, permission: P.dashboard, guide: G.homeSales, to: "/admin/dashboard" },
]

/** /admin: what's waiting, and one big button for each everyday job. */
export default function AdminHomePage() {
  usePageMeta({ title: "Home", noindex: true })
  const user = useAdminUser()
  const permissions = useAdminAuthStore((s) => s.permissions)
  const openHelp = useGuidePlayer((s) => s.openList)
  const [refunding, setRefunding] = useState(false)
  const tasks = TASKS.filter((t) => hasPermission(permissions, t.permission))

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Hi{user?.first_name ? ` ${user.first_name}` : ""}</p>
        <h1 className="mt-0.5 text-2xl sm:text-3xl">What do you want to do?</h1>
      </div>

      <TodoNow />

      {tasks.length > 0 && (
        <section aria-labelledby="home-tasks">
          <h2 id="home-tasks" className="mb-3 text-lg">
            Pick a job
          </h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {tasks.map((task) => (
              <li key={task.title} className="flex">
                <TaskButton task={task} onClick={() => setRefunding(true)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <button
        type="button"
        onClick={openHelp}
        className="flex w-full items-center gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-left transition-colors hover:bg-primary/10"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <CircleHelp className="size-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-heading font-bold">Not sure how? Show me how</span>
          <span className="block text-sm text-muted-foreground">Pick a job and it points at each button to tap, one step at a time.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      <RefundDialog open={refunding} onOpenChange={setRefunding} />
    </div>
  )
}

const taskClass =
  "flex w-full flex-col items-start gap-3 rounded-2xl border bg-card p-4 text-left shadow-soft transition-[border-color,transform] hover:border-primary/40 active:scale-[0.98] sm:p-5"

function TaskButton({ task, onClick }: { task: Task; onClick: () => void }) {
  const { title, text, Icon, to, guide } = task
  const body = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
        <Icon className="size-[22px]" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-[0.95rem] leading-snug font-bold sm:text-base">{title}</span>
        <span className="mt-1 block text-[0.8rem] leading-snug text-muted-foreground sm:text-sm">{text}</span>
      </span>
    </>
  )
  return to ? (
    <Link to={to} data-guide={guide} className={taskClass}>
      {body}
    </Link>
  ) : (
    <button type="button" data-guide={guide} onClick={onClick} aria-haspopup="dialog" className={taskClass}>
      {body}
    </button>
  )
}

function TodoNow() {
  const attention = useAttention()
  if (!attention)
    return (
      <div className="space-y-2" aria-hidden>
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-16 rounded-2xl" />
      </div>
    )
  const known = TODO.filter((t) => attention[t.key] !== undefined)
  if (!known.length) return null
  const waiting = known.filter((t) => attention[t.key])
  return (
    <section aria-labelledby="home-todo">
      <h2 id="home-todo" className="mb-3 text-lg">
        To do now
      </h2>
      {waiting.length === 0 ? (
        <p className="flex items-center gap-3 rounded-2xl border bg-card p-4 font-medium shadow-soft">
          <CircleCheckBig className="size-6 shrink-0 text-success-ink" aria-hidden /> You're all caught up
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-soft">
          {waiting.map(({ key, one, many, to, Icon }) => {
            const n = attention[key] ?? 0
            return (
              <li key={key}>
                <Link to={to} className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-muted/60 active:bg-muted">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-accent/12 text-brand-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug font-semibold">
                    <span className="font-price text-xl">{n}</span> {n === 1 ? one : many}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function RefundDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  const [asked, setAsked] = useState<boolean | null>(null)
  const change = (next: boolean) => {
    onOpenChange(next)
    if (!next) setAsked(null)
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="gap-5 rounded-2xl p-6 sm:max-w-md">
        {asked === null ? (
          <>
            <DialogHeader className="pr-8 text-left">
              <DialogTitle className="text-lg leading-snug">Did the customer ask for it on the website?</DialogTitle>
              <DialogDescription>Customers can ask to cancel or return from their account. Those are waiting for you in Returns & cancellations.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2.5">
              <Button size="xl" data-guide={G.refundAsked} onClick={() => navigate("/admin/requests")}>
                Yes, show me what they asked
              </Button>
              <Button size="xl" variant="outline" data-guide={G.refundSelf} onClick={() => setAsked(false)}>
                No, I want to do it myself
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="pr-8 text-left">
              <DialogTitle className="text-lg leading-snug">Open the order, then press Cancel and refund</DialogTitle>
              <DialogDescription>This works for paid orders that haven't shipped yet. The money goes back to the customer's card.</DialogDescription>
            </DialogHeader>
            <Button size="xl" data-guide={G.refundOrders} onClick={() => navigate("/admin/orders?status=Processing")}>
              Show the orders
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
