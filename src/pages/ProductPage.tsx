import { useEffect, useRef, useState } from "react"
import { useLoaderData } from "react-router-dom"
import { getCategoryBySlug } from "@/data"
import type { Product } from "@/data/types"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { Reveal } from "@/components/shop/Reveal"
import { ProductGallery } from "@/components/product/ProductGallery"
import { BuyBox } from "@/components/product/BuyBox"
import { TrustBadges } from "@/components/product/TrustBadges"
import { ProductTabs, type ProductTab } from "@/components/product/ProductTabs"
import { BundleOffer } from "@/components/product/BundleOffer"
import { RelatedProducts } from "@/components/product/RelatedProducts"
import { MobileBuyBar } from "@/components/product/MobileBuyBar"
import NotFoundPage from "@/pages/NotFoundPage"

export default function ProductPage() {
  // Loaded by the route (see router.tsx): null when the product doesn't exist
  const product = useLoaderData() as Product | null
  if (!product) return <NotFoundPage />
  // Remount per product so gallery, quantity and tab state start fresh
  return <ProductView key={product.id} product={product} />
}

function ProductView({ product }: { product: Product }) {
  const [tab, setTab] = useState<ProductTab>("description")
  const tabsRef = useRef<HTMLDivElement>(null)
  const category = getCategoryBySlug(product.category)

  useEffect(() => {
    document.title = `${product.title} | Maxxparcel`
    return () => {
      document.title = "Maxxparcel | PC parts, tech and digital services"
    }
  }, [product.title])

  // No reviews yet: the rating link in the buy box is commented out
  // const showReviews = () => {
  //   setTab("reviews")
  //   tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  // }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-12 sm:px-6 md:pt-8 lg:px-8">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Home", to: "/" },
          ...(category ? [{ label: category.name, to: `/category/${category.slug}` }] : []),
          { label: product.title },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <ProductGallery product={product} />
        </div>
        <div className="space-y-8">
          <BuyBox product={product} />
          <TrustBadges product={product} />
        </div>
      </div>

      <div ref={tabsRef} className="mt-14 scroll-mt-36 md:mt-20">
        <ProductTabs product={product} value={tab} onValueChange={setTab} />
      </div>

      <Reveal className="mt-14 md:mt-20">
        <BundleOffer product={product} />
      </Reveal>

      <div className="mt-14 md:mt-20">
        <RelatedProducts product={product} />
      </div>

      <MobileBuyBar product={product} />
    </div>
  )
}
