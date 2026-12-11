import { Link } from "react-router-dom"
import { ArrowUpRight } from "lucide-react"
import { getProductsByCategory, topCategories } from "@/data"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { SmartImage } from "@/components/shop/SmartImage"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"

export function CategoryTiles() {
  // The admin's featured categories (all main categories when none are featured), six at most
  const featured = topCategories().filter((c) => c.featured)
  const tiles = (featured.length ? featured : topCategories()).slice(0, 6)
  if (tiles.length === 0) return null
  return (
    <section aria-labelledby="categories-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <SectionHeader id="categories-title" title="Shop by category" description="Hardware that ships fast and services built by our own team." />
      <Reveal>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
          {tiles.map((c) => {
            const count = getProductsByCategory(c.slug).length
            return (
              <li key={c.slug}>
                <Link
                  to={`/category/${c.slug}`}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-lift"
                >
                  <div className="relative aspect-[5/4] overflow-hidden bg-muted">
                    <SmartImage
                      src={c.image}
                      width={240}
                      alt=""
                      className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-night/70 via-night/10 to-transparent" />
                    <span className="absolute bottom-3 left-3 grid size-10 place-items-center rounded-xl bg-white text-primary shadow-soft transition-all duration-300 group-hover:-rotate-6 group-hover:bg-brand-gradient group-hover:text-white">
                      <CategoryIcon name={c.icon} className="size-5" />
                    </span>
                    <ArrowUpRight
                      className="absolute top-3 right-3 size-5 translate-y-1 text-white opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                      aria-hidden
                    />
                  </div>
                  <div className="p-3 sm:p-4">
                    <p className="font-heading text-[0.95rem] font-bold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {count} {c.type === "service" ? "services" : "products"}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </Reveal>
    </section>
  )
}
