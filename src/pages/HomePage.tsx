import { Hero } from "@/components/home/Hero"
import { TrustBar } from "@/components/home/TrustBar"
import { CategoryTiles } from "@/components/home/CategoryTiles"
import { FlashDeals } from "@/components/home/FlashDeals"
import { BestSellers } from "@/components/home/BestSellers"
import { LiveAuctions } from "@/components/home/LiveAuctions"
import { ServicesBanner } from "@/components/home/ServicesBanner"
// import { ReviewsCarousel } from "@/components/home/ReviewsCarousel" // no reviews yet
import { FromTheBlog } from "@/components/home/FromTheBlog"
import { Newsletter } from "@/components/home/Newsletter"
import { usePageMeta } from "@/hooks/use-page-meta"
import { organizationData, websiteData } from "@/lib/structured-data"

export default function HomePage() {
  usePageMeta({ path: "/" }, [organizationData(), websiteData()])
  return (
    <>
      <Hero />
      <TrustBar />
      <CategoryTiles />
      <FlashDeals />
      <LiveAuctions />
      <BestSellers />
      <ServicesBanner />
      <FromTheBlog />
      {/* <ReviewsCarousel /> */}
      <Newsletter />
    </>
  )
}
