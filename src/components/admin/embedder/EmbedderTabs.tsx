import type { ReactNode } from "react"
import { NavLink } from "react-router-dom"
import { FileCode2, Images } from "lucide-react"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import type { TableParams } from "@/hooks/admin/use-table-params"
import { cn } from "@/lib/utils"

const TABS = [
  { to: "/admin/embedder", label: "Images", Icon: Images, end: true },
  { to: "/admin/embedder/saved", label: "Saved HTML", Icon: FileCode2, end: false },
]

/** The embedder's title, its actions and the Images / Saved HTML tabs (each tab is its own page and URL). */
export function EmbedderTabs({ description, actions }: { description: string; actions?: ReactNode }) {
  return (
    <>
      <AdminPageHeader title="Embedder" description={description} actions={actions} className="mb-4" />
      <nav aria-label="Embedder" className="mb-6 flex gap-1 border-b">
        {TABS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )
            }
          >
            <Icon className="size-4" aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** "Added between" two days (both included), kept in the URL as ?created_from= and ?created_to=. */
export function CreatedRangeFilter({ params }: { params: TableParams }) {
  const from = params.filters.created_from ?? ""
  const to = params.filters.created_to ?? ""
  const input = "h-10 rounded-xl border bg-card px-3 text-sm tabular-nums"
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground" role="group" aria-label="Date added">
      <span>Added</span>
      <input type="date" aria-label="Added from" value={from} max={to || today()} onChange={(e) => params.setFilter("created_from", e.target.value || null)} className={input} />
      <span aria-hidden>–</span>
      <input type="date" aria-label="Added until" value={to} min={from || undefined} max={today()} onChange={(e) => params.setFilter("created_to", e.target.value || null)} className={input} />
      {(from || to) && (
        <button
          type="button"
          onClick={() => params.setFilters({ created_from: null, created_to: null })}
          className="px-1.5 text-xs font-semibold text-primary hover:underline"
        >
          Any date
        </button>
      )}
    </div>
  )
}
