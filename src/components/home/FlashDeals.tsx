import { flashDeals } from "@/data"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { ProductCard } from "@/components/shop/ProductCard"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"
import { CountdownPill } from "@/components/home/CountdownPill"
import { endOfToday } from "@/hooks/use-countdown"

const dealsEnd = endOfToday()

export function FlashDeals() {
  const deals = flashDeals()
  return (
    <section aria-labelledby="deals-title" className="bg-card py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Carousel opts={{ align: "start", dragFree: true }}>
          <SectionHeader id="deals-title" title="Flash deals" description="New prices every day at midnight. Once they're gone, they're gone.">
            <CountdownPill target={dealsEnd} />
            <div className="hidden gap-2 md:flex">
              <CarouselPrevious className="static size-10 translate-y-0" />
              <CarouselNext className="static size-10 translate-y-0" />
            </div>
          </SectionHeader>
          <Reveal>
            <CarouselContent className="-ml-4 py-2">
              {deals.map((p) => (
                <CarouselItem key={p.id} className="basis-[78%] pl-4 sm:basis-1/2 md:basis-1/3 lg:basis-1/4">
                  <ProductCard product={p} showDiscountBadge />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Reveal>
        </Carousel>
      </div>
    </section>
  )
}
