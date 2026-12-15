import type { ReactNode } from "react"
import { Breadcrumbs, type Crumb } from "@/components/shop/Breadcrumbs"
import { cn } from "@/lib/utils"

/** Dark rounded header used by the blog, help and policy pages (same look as the category pages). */
export function PageHero({
  crumbs,
  eyebrow,
  title,
  description,
  icon,
  children,
  className,
}: {
  crumbs: Crumb[]
  eyebrow?: string
  title: string
  description?: ReactNode
  icon?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <header className={cn("relative isolate mb-8 overflow-hidden rounded-[28px] bg-night px-6 py-8 text-white sm:px-10 sm:py-12", className)}>
      <div aria-hidden className="absolute -top-24 -right-20 -z-10 size-[340px] rounded-full bg-primary/45 blur-[110px]" />
      <div aria-hidden className="absolute -bottom-32 left-1/3 -z-10 size-[300px] rounded-full bg-brand-accent/25 blur-[120px]" />
      <Breadcrumbs tone="light" items={crumbs} />
      <div className="mt-5 flex items-center gap-4">
        {icon && <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient shadow-glow">{icon}</span>}
        <div className="min-w-0">
          {eyebrow && <p className="text-xs font-bold tracking-[0.14em] text-brand-light uppercase">{eyebrow}</p>}
          <h1 className="text-3xl leading-tight sm:text-5xl">{title}</h1>
        </div>
      </div>
      {description && <p className="mt-4 max-w-2xl text-white/75">{description}</p>}
      {children}
    </header>
  )
}
