import { useRouteError } from "react-router-dom"
import { CloudOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/brand/Logo"
import { errorMessage } from "@/lib/api"

/** Shown when the catalogue can't be loaded (API down or unreachable). */
export default function StoreErrorPage() {
  const error = useRouteError()
  const message = errorMessage(error) || "Something went wrong while loading the store."
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <section className="mx-auto max-w-lg text-center">
        <Logo className="mx-auto h-9 w-auto" />
        <span className="mx-auto mt-10 grid size-16 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow">
          <CloudOff className="size-8" aria-hidden />
        </span>
        <h1 className="mt-6 text-3xl sm:text-4xl">We'll be right back</h1>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">{message}</p>
        <Button size="xl" className="mt-8" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </section>
    </div>
  )
}
