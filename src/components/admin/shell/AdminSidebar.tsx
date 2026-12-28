import { useState } from "react"
import { NavLink } from "react-router-dom"
import { ChevronDown, ListCollapse, ListTree } from "lucide-react"
import { G } from "@/lib/admin/guide-targets"
import { adminHref, badgeCount, type AdminNavItem } from "@/lib/admin/nav"
import { useAttention, useMenuMode, useVisibleNav } from "@/hooks/admin/use-admin-nav"
import { cn } from "@/lib/utils"

const GROUPS_KEY = "maxxparcel-admin-nav-closed"

function readClosed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "[]") as string[]
  } catch {
    return []
  }
}

export function NavBadge({ value, className }: { value: number; className?: string }) {
  if (!value) return null
  return (
    <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white tabular-nums", className)}>
      {value > 99 ? "99+" : value}
    </span>
  )
}

function NavItem({ item, count, collapsed }: { item: AdminNavItem; count: number; collapsed?: boolean }) {
  const { path, label, Icon, guide } = item
  return (
    <li>
      <NavLink
        to={adminHref(path)}
        end={path === ""}
        data-guide={guide}
        title={collapsed ? label : undefined}
        className={({ isActive }) =>
          cn(
            "relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            collapsed && "justify-center px-0",
            isActive && "bg-primary text-primary-foreground shadow-soft hover:bg-primary hover:text-primary-foreground",
          )
        }
      >
        <Icon className="size-[18px] shrink-0" aria-hidden />
        {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
        {collapsed ? (
          count > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-accent ring-2 ring-sidebar" aria-hidden />
        ) : (
          <NavBadge value={count} className="ml-auto" />
        )}
        {count ? <span className="sr-only">, {count} need attention</span> : null}
      </NavLink>
    </li>
  )
}

/** The computer's sidebar: the short list in simple mode, every section in groups otherwise. */
export function AdminNav({ collapsed }: { collapsed?: boolean }) {
  const groups = useVisibleNav()
  const { simple, items } = useMenuMode()
  const attention = useAttention()
  const [closed, setClosed] = useState<string[]>(readClosed)

  const toggle = (id: string) => {
    const next = closed.includes(id) ? closed.filter((c) => c !== id) : [...closed, id]
    setClosed(next)
    localStorage.setItem(GROUPS_KEY, JSON.stringify(next))
  }

  if (simple)
    return (
      <nav aria-label="Admin">
        <ul className="flex flex-col gap-1 pt-1">
          {items.map((item) => (
            <NavItem key={item.path} item={item} count={badgeCount(item, attention)} collapsed={collapsed} />
          ))}
        </ul>
      </nav>
    )

  return (
    <nav aria-label="Admin" className="flex flex-col gap-4">
      {groups.map((group) => {
        const open = collapsed || !closed.includes(group.id)
        const listId = `admin-nav-${group.id}`
        const groupBadge = group.items.reduce((sum, i) => sum + badgeCount(i, attention), 0)
        return (
          <div key={group.id}>
            {collapsed ? (
              <div className="mx-auto mb-1 h-px w-6 bg-border first:hidden" aria-hidden />
            ) : (
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={open}
                aria-controls={listId}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase transition-colors hover:text-foreground"
              >
                {group.label}
                {!open && groupBadge > 0 && <span className="size-1.5 rounded-full bg-brand-accent" aria-label={`${groupBadge} need attention`} />}
                <ChevronDown className={cn("ml-auto size-3.5 transition-transform", !open && "-rotate-90")} aria-hidden />
              </button>
            )}
            {open && (
              <ul id={listId} className="mt-1 flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <NavItem key={item.path} item={item} count={badgeCount(item, attention)} collapsed={collapsed} />
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </nav>
  )
}

/** "Show everything" / "Simple menu", at the end of the menu. */
export function MenuModeButton({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  const { simple, canSwitch, setSimple } = useMenuMode()
  if (!canSwitch) return null
  const label = simple ? "Show everything" : "Simple menu"
  const Icon = simple ? ListTree : ListCollapse
  return (
    <button
      type="button"
      data-guide={G.menuMode}
      onClick={() => setSimple(!simple)}
      title={collapsed ? label : undefined}
      className={cn(
        "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/8",
        collapsed && "justify-center px-0",
        className,
      )}
    >
      <Icon className="size-[18px] shrink-0" aria-hidden />
      <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
    </button>
  )
}
