import type { Product } from "@/data/types"
import { bestSellers, products } from "@/data"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { ProductCard } from "@/components/shop/ProductCard"
import { SectionHeader } from "@/components/home/SectionHeader"

/** Same category first, then best sellers of the same type, up to 8. */
function related(product: Product) {
  const same = products.filter((p) => p.category === product.category && p.id !== product.id)
  const rest = bestSellers().filter((p) => p.type === product.type && p.category !== product.category)
  return [...same, ...rest].slice(0, 8)
}

export function RelatedProducts({ product }: { product: Product }) {
  const items = related(product)
  return (
    <section aria-labelledby="related-title">
      <Carousel opts={{ align: "start", dragFree: true }}>
        <SectionHeader id="related-title" title="You may also like">
          <div className="flex gap-2">
            <CarouselPrevious className="static size-10 translate-y-0" />
            <CarouselNext className="static size-10 translate-y-0" />
          </div>
        </SectionHeader>
        <CarouselContent className="-ml-4 py-2">
          {items.map((p) => (
            <CarouselItem key={p.id} className="basis-[78%] pl-4 sm:basis-1/2 md:basis-1/3 lg:basis-1/4">
              <ProductCard product={p} />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
