import { useEffect } from "react"
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom"
import { RefreshCw, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ApiError, errorMessage } from "@/lib/api"
import { logger } from "@/lib/logger"

/** A crash inside the admin: says so plainly, reports it (it shows up under Client errors) and offers a reload. */
export default function AdminErrorPage() {
  const error = useRouteError()
  const chunkFailed = error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(error.message)
  useEffect(() => {
    if (error instanceof ApiError || isRouteErrorResponse(error)) return
    logger.error(error instanceof Error ? error.message : "An admin page crashed", { error, context: { source: "admin route error" } })
  }, [error])
  const message = chunkFailed
    ? "A newer version of the admin was published. Reload to get it."
    : errorMessage(error) || "Something broke on this page. It has been reported."
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4">
      <section className="mx-auto max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <TriangleAlert className="size-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl sm:text-3xl">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 max-sm:w-full max-sm:action-row">
          <Button size="xl" onClick={() => window.location.reload()}>
            <RefreshCw data-icon="inline-start" /> Reload
          </Button>
          <Button size="xl" variant="outline" asChild>
            <Link to="/admin">Go to Home</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
