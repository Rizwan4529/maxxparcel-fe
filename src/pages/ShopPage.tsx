import { Link, useSearchParams } from "react-router-dom"
import { X } from "lucide-react"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { ProductListing } from "@/components/shop/ProductListing"
import { usePageMeta } from "@/hooks/use-page-meta"

export default function ShopPage() {
  const [params] = useSearchParams()
  const q = params.get("q")?.trim() ?? ""
  // Searches and filtered or sorted views are thin copies of the shop: kept out of search results (as the server does)
  const filtered = [...params.keys()].length > 0
  usePageMeta(
    q
      ? { title: `Results for “${q}”`, noindex: true, path: "/shop" }
      : {
          title: "Shop all products",
          description: "PC parts, laptops and peripherals that ship fast, plus web and design services from our studio.",
          path: "/shop",
          noindex: filtered,
        },
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <header className="mb-8">
        <Breadcrumbs
          items={
            q
              ? [{ label: "Home", to: "/" }, { label: "Shop", to: "/shop" }, { label: "Search" }]
              : [{ label: "Home", to: "/" }, { label: "Shop" }]
          }
        />
        {q ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl leading-tight sm:text-4xl">Results for “{q}”</h1>
            <Link
              to="/shop"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden /> Clear search
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Shop all products</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              PC parts, laptops and peripherals that ship fast, plus web and design services from our studio.
            </p>
          </>
        )}
      </header>
      <ProductListing />
    </div>
  )
}
