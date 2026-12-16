import type { ReactNode } from "react"
import { RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Empty list, in the store's dashed-card style. */
export function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">{icon}</span>
      <h2 className="mt-4 text-xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{text}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}

/** A failed load with a retry button. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-3xl border bg-card px-6 py-12 text-center" role="alert">
      <h2 className="text-xl">We couldn't load this</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{message}</p>
      <Button size="xl" variant="outline" className="mt-6" onClick={onRetry}>
        <RotateCw data-icon="inline-start" /> Try again
      </Button>
    </div>
  )
}
