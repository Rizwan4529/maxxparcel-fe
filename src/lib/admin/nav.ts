import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  CodeXml,
  FileWarning,
  FolderTree,
  Gavel,
  HelpCircle,
  History,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  Mail,
  MailX,
  Megaphone,
  Newspaper,
  Package,
  Percent,
  Radio,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  Tags,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react"
import { P } from "@/lib/admin/permissions"
import type { Attention } from "@/lib/admin/api"

export type AdminNavItem = {
  /** Path under /admin ("" = the dashboard) */
  path: string
  label: string
  Icon: LucideIcon
  /** Needed to see the item and open the page (null = every staff member) */
  permission: string | null
  /** Sidebar badge from the attention counts */
  badge?: keyof Attention
}

export type AdminNavGroup = { id: string; label: string; items: AdminNavItem[] }

/** The admin's sections. The sidebar, the router gates and the breadcrumb all read this list. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { path: "", label: "Dashboard", Icon: LayoutDashboard, permission: P.dashboard },
      { path: "analytics", label: "Analytics", Icon: BarChart3, permission: P.profit },
    ],
  },
  {
    id: "catalogue",
    label: "Catalogue",
    items: [
      { path: "products", label: "Products", Icon: Package, permission: P.readProduct },
      { path: "categories", label: "Categories", Icon: FolderTree, permission: P.readCategory },
      { path: "tags", label: "Tags", Icon: Tags, permission: P.readTag },
    ],
  },
  {
    id: "auctions",
    label: "Auctions",
    items: [
      { path: "auctions", label: "Auctions", Icon: Gavel, permission: P.readAuction },
      { path: "live", label: "Live sessions", Icon: Radio, permission: P.readAuction },
      { path: "bids", label: "Bidding history", Icon: History, permission: P.readAuction },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    items: [
      { path: "orders", label: "Orders", Icon: Receipt, permission: P.readOrder, badge: "orders_to_ship" },
      { path: "requests", label: "Returns & cancellations", Icon: RotateCcw, permission: P.readOrder, badge: "requests_open" },
      { path: "shipping-labels", label: "Shipping labels", Icon: Truck, permission: P.shippingLabel },
      { path: "promo-codes", label: "Promo codes", Icon: Percent, permission: P.readPromo },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    items: [
      { path: "customers", label: "Customers", Icon: Users, permission: P.readCustomer },
      { path: "subscribers", label: "Newsletter subscribers", Icon: Mail, permission: P.readNewsletter },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    items: [
      { path: "campaigns", label: "Campaigns", Icon: Megaphone, permission: P.readCampaign },
      { path: "suppressions", label: "Suppression list", Icon: MailX, permission: P.suppression },
      { path: "email-activity", label: "Email activity", Icon: ClipboardList, permission: P.readCampaign },
      { path: "notifications", label: "Notifications", Icon: Bell, permission: P.readCampaign },
    ],
  },
  {
    id: "content",
    label: "Content",
    items: [
      { path: "blog", label: "Blog", Icon: Newspaper, permission: P.readNews },
      { path: "faqs", label: "FAQs", Icon: HelpCircle, permission: P.readFaq },
      { path: "embedder", label: "Embedder", Icon: CodeXml, permission: P.readHotlink },
      { path: "inbox", label: "Contact inbox", Icon: Inbox, permission: P.readContact, badge: "contact_new" },
      { path: "pages", label: "Pages & announcement bar", Icon: LayoutTemplate, permission: P.readBusiness },
    ],
  },
  {
    id: "team",
    label: "Team",
    items: [
      { path: "staff", label: "Staff", Icon: UserCog, permission: P.readUser },
      { path: "roles", label: "Roles & permissions", Icon: ShieldCheck, permission: P.readRole },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [
      { path: "activity", label: "Activity log", Icon: BookOpen, permission: P.readAudit },
      { path: "client-errors", label: "Client errors", Icon: FileWarning, permission: P.readAudit },
      { path: "settings", label: "Settings", Icon: Settings, permission: P.readBusiness },
    ],
  },
]

export const ADMIN_ITEMS = ADMIN_NAV.flatMap((g) => g.items)

export const adminHref = (path: string) => (path ? `/admin/${path}` : "/admin")

/** The nav item a location belongs to (/admin/orders/12 -> Orders). */
export function findAdminItem(pathname: string) {
  const rest = pathname.replace(/^\/admin\/?/, "").split("/")[0] ?? ""
  return ADMIN_ITEMS.find((i) => i.path === rest)
}
