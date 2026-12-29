import { Link } from "react-router-dom"
import { PackageX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SearchBox } from "@/components/layout/SearchBox"
import { usePageMeta } from "@/hooks/use-page-meta"

export default function NotFoundPage() {
  usePageMeta({ title: "Page not found", noindex: true })
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 text-center sm:py-24">
      <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow">
        <PackageX className="size-8" aria-hidden />
      </span>
      <p className="mt-6 font-price text-sm text-primary">Error 404</p>
      <h1 className="mt-2 text-3xl sm:text-4xl">This page went missing in transit</h1>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">
        The link may be broken or the page may have moved. Search for what you need, or head back to the store.
      </p>
      <SearchBox className="mx-auto mt-8 max-w-md text-left" />
      <div className="mt-8 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:action-row">
        <Button size="xl" asChild>
          <Link to="/">Back to home</Link>
        </Button>
        <Button size="xl" variant="outline" className="bg-card" asChild>
          <Link to="/shop">Browse all products</Link>
        </Button>
      </div>
    </section>
  )
}
