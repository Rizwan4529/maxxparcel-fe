import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type SectionHeaderProps = {
  id: string
  title: string
  description?: string
  /** Right-aligned extras: a link, a countdown or carousel arrows */
  children?: ReactNode
  className?: string
}

export function SectionHeader({ id, title, description, children, className }: SectionHeaderProps) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8", className)}>
      <div className="max-w-2xl">
        <h2 id={id} className="text-2xl leading-tight sm:text-3xl">
          {title}
        </h2>
        {description && <p className="mt-2 text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  )
}
