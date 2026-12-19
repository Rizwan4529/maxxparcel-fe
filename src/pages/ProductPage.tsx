import { useRef, useState } from "react"
import { useLoaderData } from "react-router-dom"
import { getCategoryBySlug, isInStock } from "@/data"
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
import { AuctionBuyBox } from "@/components/auction/AuctionBuyBox"
import { AuctionMobileBar } from "@/components/auction/AuctionMobileBar"
import { BidHistoryPanel } from "@/components/auction/BidHistoryPanel"
import { useLiveAuction } from "@/hooks/use-live-auction"
import type { AuctionState } from "@/data/types"
import NotFoundPage from "@/pages/NotFoundPage"
import { usePageMeta } from "@/hooks/use-page-meta"
import { SITE_URL, productDescription } from "@/lib/seo"
import { breadcrumbList, offerExtras } from "@/lib/structured-data"
import { STORE } from "@/lib/store-config"

export default function ProductPage() {
  // Loaded by the route (see router.tsx): null when the product doesn't exist
  const product = useLoaderData() as Product | null
  if (!product) return <NotFoundPage />
  // Remount per product so gallery, quantity and tab state start fresh
  if (product.auction) return <AuctionLotView key={product.id} product={product} initial={product.auction} />
  return <ProductView key={product.id} product={product} />
}

function ProductView({ product }: { product: Product }) {
  const [tab, setTab] = useState<ProductTab>("description")
  const tabsRef = useRef<HTMLDivElement>(null)
  const category = getCategoryBySlug(product.category)
  useProductMeta(product)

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

/** Link previews and Google's product details (no rating fields: there are no reviews). */
function useProductMeta(product: Product, auction?: AuctionState) {
  const category = getCategoryBySlug(product.category)
  const path = `/product/${product.slug}`
  const image = product.images[0]?.startsWith("http") ? product.images[0] : undefined
  const price = auction ? (auction.currentBid ?? auction.startingBid) : product.price
  const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: STORE.currency })
  const shipping = Number.isFinite(STORE.freeShippingThreshold)
    ? `free US shipping over ${cents.format(STORE.freeShippingThreshold)}`
    : "fast US shipping"
  const pitch = auction
    ? `Bid on ${product.title} at Maxxparcel. Current price ${cents.format(price)}.`
    : product.type === "physical"
      ? `Buy ${product.title} for ${cents.format(price)} at Maxxparcel. ${isInStock(product) ? "In stock" : "Out of stock"}, ${shipping}, ${STORE.returnDays}-day returns.`
      : `Buy ${product.title} for ${cents.format(price)} at Maxxparcel, delivered by our own studio.`
  // Same data the server sends with the first load (maxxparcel-be apps/seo/pages.py product_page)
  usePageMeta(
    {
      title: product.title,
      description: productDescription(product.shortDescription || product.longDescription, pitch),
      image,
      type: "product",
      path,
    },
    [
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description: product.shortDescription || undefined,
        image: product.images.filter((src) => src.startsWith("http")).slice(0, 4),
        sku: product.sku || product.id,
        gtin: product.gtin,
        mpn: product.mpn,
        brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
        category: category?.name,
        offers: {
          "@type": "Offer",
          url: `${SITE_URL}${path}`,
          priceCurrency: STORE.currency,
          price: price.toFixed(2),
          availability: auction
            ? auction.status === "Ended"
              ? "https://schema.org/SoldOut"
              : "https://schema.org/InStock"
            : isInStock(product)
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
          priceValidUntil: !auction && product.saleEndsAt ? product.saleEndsAt.slice(0, 10) : undefined,
          ...(product.type === "physical" ? offerExtras(price) : {}),
        },
      },
      breadcrumbList([
        { name: "Home", path: "/" },
        ...(category ? [{ name: category.name, path: `/category/${category.slug}` }] : []),
        { name: product.title, path },
      ]),
    ],
  )
}

/** A product that is (or was) an auction lot: bidding box and live bid history instead of Buy now. */
function AuctionLotView({ product, initial }: { product: Product; initial: AuctionState }) {
  const [tab, setTab] = useState<ProductTab>("description")
  const historyRef = useRef<HTMLElement>(null)
  const category = getCategoryBySlug(product.category)
  const { auction, history, historyError, refresh, reloadHistory } = useLiveAuction(product.id, initial)
  useProductMeta(product, auction)

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-12 sm:px-6 md:pt-8 lg:px-8">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Home", to: "/" },
          { label: "Auctions", to: "/auctions" },
          { label: auction.auctionTitle, to: `/auction/${auction.auctionId}` },
          { label: product.title },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <ProductGallery product={product} />
        </div>
        <div className="space-y-8">
          <AuctionBuyBox
            product={product}
            auction={auction}
            youLead={history && history.total_bids > 0 ? history.you_lead : null}
            onZero={refresh}
            onBidPlaced={reloadHistory}
            onShowHistory={() => historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          />
          <BidHistoryPanel ref={historyRef} auction={auction} history={history} error={historyError} onRetry={reloadHistory} />
        </div>
      </div>

      <div className="mt-14 scroll-mt-36 md:mt-20">
        <ProductTabs product={product} value={tab} onValueChange={setTab} />
      </div>

      {category && (
        <div className="mt-14 md:mt-20">
          <RelatedProducts product={product} />
        </div>
      )}

      <AuctionMobileBar product={product} auction={auction} onBidPlaced={reloadHistory} />
    </div>
  )
}
