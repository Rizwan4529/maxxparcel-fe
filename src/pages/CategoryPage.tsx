import { useParams } from "react-router-dom"
import { Clock, Truck } from "lucide-react"
import { getCategoryBySlug, getProductsByCategory } from "@/data"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { ProductListing } from "@/components/shop/ProductListing"
import { CategoryGuide } from "@/components/shop/CategoryGuide"
import { breadcrumbList, itemList } from "@/lib/structured-data"
import { STORE } from "@/lib/store-config"
import NotFoundPage from "@/pages/NotFoundPage"
import { usePageMeta } from "@/hooks/use-page-meta"

export default function CategoryPage() {
  const { slug = "" } = useParams()
  const category = getCategoryBySlug(slug)
  const path = `/category/${slug}`
  // Same data the server sends with the first load (maxxparcel-be apps/seo/pages.py category_page)
  usePageMeta(
    category
      ? {
          title: category.seoTitle || category.name,
          description: category.seoDescription || category.description,
          image: category.image?.startsWith("http") ? category.image : undefined,
          path,
        }
      : null,
    category
      ? [
          breadcrumbList([
            { name: "Home", path: "/" },
            { name: "Shop", path: "/shop" },
            { name: category.name, path },
          ]),
          itemList(getProductsByCategory(category.slug).slice(0, 48).map((p) => `/product/${p.slug}`)),
        ]
      : null,
  )
  if (!category) return <NotFoundPage />

  const count = getProductsByCategory(category.slug).length
  const isService = category.type === "service"

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <header className="relative isolate mb-8 overflow-hidden rounded-[28px] bg-night px-6 py-8 text-white sm:px-10 sm:py-12">
        <img src={category.image} alt="" className="absolute inset-0 -z-20 size-full object-cover opacity-35" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-night via-night/85 to-night/30" />
        <Breadcrumbs tone="light" items={[{ label: "Home", to: "/" }, { label: "Shop", to: "/shop" }, { label: category.name }]} />
        <div className="mt-5 flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient shadow-glow">
            <CategoryIcon name={category.icon} className="size-7" />
          </span>
          <h1 className="text-3xl leading-tight sm:text-5xl">{category.name}</h1>
        </div>
        <p className="mt-4 max-w-xl text-white/75">{category.description}</p>
        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm text-white/85">
          {isService ? <Clock className="size-4" aria-hidden /> : <Truck className="size-4" aria-hidden />}
          {count}{" "}
          {isService ? "services, delivered online" : `products, free shipping over $${STORE.freeShippingThreshold}`}
        </p>
      </header>
      {/* Outline for screen readers and crawlers: the cards' h3 titles sit under this */}
      <h2 className="sr-only">
        {category.name} {isService ? "services" : "products"}
      </h2>
      <ProductListing key={category.slug} category={category.slug} />
      <CategoryGuide category={category} />
    </div>
  )
}
