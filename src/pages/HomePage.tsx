import { Hero } from "@/components/home/Hero"
import { TrustBar } from "@/components/home/TrustBar"
import { CategoryTiles } from "@/components/home/CategoryTiles"
import { FlashDeals } from "@/components/home/FlashDeals"
import { BestSellers } from "@/components/home/BestSellers"
import { ServicesBanner } from "@/components/home/ServicesBanner"
// import { ReviewsCarousel } from "@/components/home/ReviewsCarousel" // no reviews yet
import { Newsletter } from "@/components/home/Newsletter"

export default function HomePage() {
  return (
    <>
      <Hero />
      <TrustBar />
      <CategoryTiles />
      <FlashDeals />
      <BestSellers />
      <ServicesBanner />
      {/* <ReviewsCarousel /> */}
      <Newsletter />
    </>
  )
}
