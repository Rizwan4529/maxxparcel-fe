import { Link } from "react-router-dom"
import { BadgeCheck } from "lucide-react"
import { getProductById } from "@/data"
import { storeReviews, storeRating } from "@/data/reviews"
import { imageAt } from "@/data/unsplash"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { Rating } from "@/components/shop/Rating"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"
import { formatCount } from "@/lib/format"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

export function ReviewsCarousel() {
  return (
    <section aria-labelledby="reviews-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <Carousel opts={{ align: "start" }}>
        <SectionHeader
          id="reviews-title"
          title="Shoppers love Maxxparcel"
          description={`Rated ${storeRating.average} out of 5 across ${formatCount(storeRating.count)} verified reviews.`}
        >
          <div className="flex gap-2">
            <CarouselPrevious className="static size-10 translate-y-0" />
            <CarouselNext className="static size-10 translate-y-0" />
          </div>
        </SectionHeader>
        <Reveal>
          <CarouselContent className="-ml-4 py-2">
            {storeReviews.map((r) => {
              const product = getProductById(r.productId)
              return (
                <CarouselItem key={r.id} className="basis-[88%] pl-4 sm:basis-1/2 lg:basis-1/3">
                  <figure className="flex h-full flex-col rounded-2xl border bg-card p-6 shadow-soft">
                    <Rating value={r.rating} />
                    <blockquote className="mt-4 flex-1">
                      <p className="font-heading text-lg leading-snug font-bold">{r.title}</p>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
                    </blockquote>
                    <figcaption className="mt-6 flex items-center justify-between gap-3 border-t pt-4">
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          {r.name}
                          <BadgeCheck className="size-4 text-primary" aria-label="Verified buyer" />
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {r.location}, {dateFmt.format(new Date(r.date))}
                        </p>
                      </div>
                      {product && (
                        <Link to={`/product/${product.slug}`} className="shrink-0" aria-label={`Bought: ${product.title}`} title={product.title}>
                          <img src={imageAt(product.images[0], 120)} alt="" className="size-11 rounded-lg object-cover ring-1 ring-border" loading="lazy" />
                        </Link>
                      )}
                    </figcaption>
                  </figure>
                </CarouselItem>
              )
            })}
          </CarouselContent>
        </Reveal>
      </Carousel>
    </section>
  )
}
