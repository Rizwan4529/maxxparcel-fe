import { useEffect } from "react"
import { isRouteErrorResponse, useRouteError } from "react-router-dom"
import { CloudOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/brand/Logo"
import { ApiError, errorMessage } from "@/lib/api"
import { logger } from "@/lib/logger"

/** Shown when the catalogue can't be loaded (API down or unreachable). */
export default function StoreErrorPage() {
  const error = useRouteError()
  const message = errorMessage(error) || "Something went wrong while loading the store."
  useEffect(() => {
    // API failures were reported by the API client already
    if (error instanceof ApiError || isRouteErrorResponse(error)) return
    logger.error(error instanceof Error ? error.message : "The page crashed", { error, context: { source: "route error" } })
  }, [error])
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
