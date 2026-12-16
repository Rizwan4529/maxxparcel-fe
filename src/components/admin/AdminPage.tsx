import type { ReactNode } from "react"
import { Construction } from "lucide-react"
import { cn } from "@/lib/utils"

/** Page title row: heading, one-line description and the page's main actions on the right. */
export function AdminPageHeader({ title, description, actions, className }: { title: string; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** A section not built yet: says so plainly instead of showing made-up data. */
export function ComingSoon({ title, what }: { title: string; what: string }) {
  return (
    <>
      <AdminPageHeader title={title} />
      <div className="rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <Construction className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl">Coming in the next step</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{what}</p>
      </div>
    </>
  )
}
