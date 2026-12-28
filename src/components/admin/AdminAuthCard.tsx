import type { ReactNode } from "react"
import { Logo } from "@/components/brand/Logo"

/** The admin's sign-in frame: night background with the brand glow, one card. */
export function AdminAuthCard({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-night px-4 py-10">
      <div aria-hidden className="absolute -top-40 -left-32 size-[520px] rounded-full bg-primary/50 blur-[120px]" />
      <div aria-hidden className="absolute -right-24 -bottom-48 size-[480px] rounded-full bg-brand-accent/40 blur-[120px]" />
      <main className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo tone="dark" className="h-9" />
        </div>
        <div className="rounded-3xl bg-card p-6 shadow-lift sm:p-8">
          <h1 className="text-2xl">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
          {children}
        </div>
        <p className="mt-6 text-center text-sm text-white/60">
          {/* A full page load: the installed admin opens the store in a browser view with a way back */}
          <a href="/" className="hover:text-white">
            Back to the store
          </a>
        </p>
      </main>
    </div>
  )
}
