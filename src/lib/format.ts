const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

/** $1,999 for whole amounts, $39.99 otherwise. */
export function formatPrice(amount: number) {
  return Number.isInteger(amount) ? usdWhole.format(amount) : usd.format(amount)
}

/** Round money to cents to avoid floating point drift. */
export const roundMoney = (n: number) => Math.round(n * 100) / 100

export const formatCount = (n: number) => new Intl.NumberFormat("en-US").format(n)
