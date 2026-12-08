import { Link } from "react-router-dom"
import { bestSellers } from "@/data"
import { Button } from "@/components/ui/button"
import { ProductCard } from "@/components/shop/ProductCard"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"

export function BestSellers() {
  const items = bestSellers().slice(0, 8)
  return (
    <section aria-labelledby="best-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <SectionHeader id="best-title" title="Best sellers" description="What other shoppers are buying this month.">
        <Button variant="outline" className="h-10 rounded-full px-4" asChild>
          <Link to="/shop?sort=popular">See all</Link>
        </Button>
      </SectionHeader>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {items.map((p, i) => (
          <li key={p.id}>
            <Reveal delay={(i % 4) * 0.06} className="h-full">
              <ProductCard product={p} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  )
}
