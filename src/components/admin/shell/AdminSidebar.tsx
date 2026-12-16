import { useState } from "react"
import { NavLink } from "react-router-dom"
import { ChevronDown } from "lucide-react"
import { adminHref } from "@/lib/admin/nav"
import { type Attention } from "@/lib/admin/api"
import { useAttention, useVisibleNav } from "@/hooks/admin/use-admin-nav"
import { cn } from "@/lib/utils"

const GROUPS_KEY = "maxxparcel-admin-nav-closed"

function readClosed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "[]") as string[]
  } catch {
    return []
  }
}

function Badge({ value, collapsed }: { value: number | undefined; collapsed?: boolean }) {
  if (!value) return null
  const text = value > 99 ? "99+" : String(value)
  return collapsed ? (
    <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-accent ring-2 ring-sidebar" aria-hidden />
  ) : (
    <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white tabular-nums">
      {text}
    </span>
  )
}

export function AdminNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const groups = useVisibleNav()
  const attention: Attention = useAttention() ?? {}
  const [closed, setClosed] = useState<string[]>(readClosed)

  const toggle = (id: string) => {
    const next = closed.includes(id) ? closed.filter((c) => c !== id) : [...closed, id]
    setClosed(next)
    localStorage.setItem(GROUPS_KEY, JSON.stringify(next))
  }

  return (
    <nav aria-label="Admin" className="flex flex-col gap-4">
      {groups.map((group) => {
        const open = collapsed || !closed.includes(group.id)
        const listId = `admin-nav-${group.id}`
        const groupBadge = group.items.reduce((sum, i) => sum + (i.badge ? (attention[i.badge] ?? 0) : 0), 0)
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
                {group.items.map(({ path, label, Icon, badge }) => {
                  const count = badge ? attention[badge] : undefined
                  return (
                    <li key={path}>
                      <NavLink
                        to={adminHref(path)}
                        end={path === ""}
                        onClick={onNavigate}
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
                        <Badge value={count} collapsed={collapsed} />
                        {count ? <span className="sr-only">, {count} need attention</span> : null}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </nav>
  )
}
