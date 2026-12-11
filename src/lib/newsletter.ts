import { api } from "@/lib/api"

export const NEWSLETTER_CONSENT = "Email me new products, auctions and deals"

export type AccountNewsletter = { subscribed: boolean; status: string | null; preferences_token: string | null }

export const getAccountNewsletter = () => api<AccountNewsletter>("newsletter/v1/me/")

/** The signed-in customer's newsletter box (profile or checkout). */
export const setAccountNewsletter = (subscribed: boolean, source: "profile" | "checkout") =>
  api<AccountNewsletter>("newsletter/v1/me/", {
    method: "PATCH",
    body: { subscribed, source, consent_text: subscribed ? NEWSLETTER_CONSENT : "" },
  })
