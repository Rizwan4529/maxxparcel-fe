/**
 * schema.org data for Google's rich results. The server sends the same data with the first page load
 * (maxxparcel-be apps/seo/pages.py); keep the two in step when changing either.
 */
import { SITE_NAME, SITE_URL } from "@/lib/seo"
import { STORE } from "@/lib/store-config"

const CONTEXT = "https://schema.org"
/** Same-day dispatch before the cut-off, standard delivery in 3 to 5 business days, US only */
const HANDLING_DAYS = [0, 1] as const
const TRANSIT_DAYS = [3, 5] as const
const SHIP_COUNTRY = "US"

export type Crumb = { name: string; path: string }

export function breadcrumbList(items: Crumb[]) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  }
}

/** The products on a listing page, in order */
export function itemList(paths: string[]) {
  return {
    "@context": CONTEXT,
    "@type": "ItemList",
    itemListElement: paths.map((path, index) => ({ "@type": "ListItem", position: index + 1, url: `${SITE_URL}${path}` })),
  }
}

export function organizationData() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/icon-512.png`,
    contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: STORE.supportEmail },
  }
}

/** The site and its search box (Google can show a search field under the result) */
export function websiteData() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/shop?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  }
}

const days = (range: readonly [number, number]) => ({ "@type": "QuantitativeValue", minValue: range[0], maxValue: range[1], unitCode: "DAY" })

/** Shipping and returns on a physical product's offer, the way Google's merchant listings want them */
export function offerExtras(price: number) {
  const fee = price >= STORE.freeShippingThreshold ? 0 : STORE.standardShipping
  return {
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: fee.toFixed(2), currency: STORE.currency },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: SHIP_COUNTRY },
      deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: days(HANDLING_DAYS), transitTime: days(TRANSIT_DAYS) },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: SHIP_COUNTRY,
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: STORE.returnDays,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees:
        STORE.returnShippingPaidBy === "store" ? "https://schema.org/FreeReturn" : "https://schema.org/ReturnFeesCustomerResponsibility",
    },
  }
}
