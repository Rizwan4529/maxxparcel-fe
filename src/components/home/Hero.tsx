import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Flame, Sparkles, /* Star, */ Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
// import { Rating } from "@/components/shop/Rating" // no reviews yet
import { Price } from "@/components/shop/Price"
import { SmartImage } from "@/components/shop/SmartImage"
import { StockStatus } from "@/components/shop/StockStatus"
import { heroProducts, topCategories } from "@/data"
// import { storeRating } from "@/data/reviews" // no reviews yet
import { endOfWeek, pad2, useCountdown } from "@/hooks/use-countdown"
import { useBuyNow } from "@/hooks/use-buy-now"
import { parseApiDate /* , formatCount */ } from "@/lib/format"

const weeklyDealEnds = endOfWeek()

/** Speed lines borrowed from the logo: they trail the product card like the box's motion lines. */
const lines = [
  { top: "14%", width: "62%", delay: 0.3 },
  { top: "27%", width: "38%", delay: 0.42 },
  { top: "40%", width: "100%", delay: 0.35 },
  { top: "53%", width: "74%", delay: 0.5 },
  { top: "66%", width: "46%", delay: 0.45 },
  { top: "79%", width: "84%", delay: 0.38 },
]

const ease = [0.22, 1, 0.36, 1] as const

/** How long each pick stays before the next one slides in */
const ROTATE_MS = 7000

export function Hero() {
  // Every pick a customer can buy, in the admin's order; the first is the product of the week
  const items = heroProducts()
  const [at, setAt] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduceMotion = useReducedMotion()
  const index = items.length ? at % items.length : 0
  const product = items[index]
  const servicesCategory = topCategories().find((c) => c.type === "service")
  const buyNow = useBuyNow()
  // A real sale ends when the admin set it to; otherwise the weekly pick changes on Sunday
  const t = useCountdown(product?.saleEndsAt ? parseApiDate(product.saleEndsAt) : weeklyDealEnds)

  // Moves on by itself, except while the shopper points at or tabs into the card, or asked for less motion
  useEffect(() => {
    if (items.length < 2 || paused || reduceMotion) return
    const timer = window.setTimeout(() => setAt((value) => value + 1), ROTATE_MS)
    return () => window.clearTimeout(timer)
  }, [at, items.length, paused, reduceMotion])

  return (
    <section aria-labelledby="hero-title" className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 md:pt-8 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-night text-white">
        {/* Glow */}
        <div aria-hidden className="absolute -top-40 -left-32 -z-10 size-[520px] rounded-full bg-primary/50 blur-[120px]" />
        <div aria-hidden className="absolute -right-24 -bottom-48 -z-10 size-[480px] rounded-full bg-brand-accent/40 blur-[120px]" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]"
        />

        <div className="grid items-center gap-10 px-6 py-10 sm:px-10 md:py-14 lg:grid-cols-[1.1fr_1fr] lg:gap-6 lg:px-14 lg:py-16">
          {/* Copy */}
          <div className="max-w-xl">
            <motion.h1
              id="hero-title"
              className="text-[2.5rem] leading-[1.04] tracking-[-0.028em] text-balance sm:text-6xl lg:text-[4.25rem]"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease }}
            >
              Upgrade your rig. Launch your website. One checkout.
            </motion.h1>
            <motion.p
              className="mt-5 max-w-md text-base leading-relaxed text-white/70 sm:text-lg"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease, delay: 0.12 }}
            >
              GPUs, CPUs and laptops ship within two days. Websites and design from our own studio start the same
              week.
            </motion.p>
            <motion.div
              className="mt-8 flex flex-wrap gap-3 max-sm:action-row"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease, delay: 0.2 }}
            >
              <Button size="xl" variant="gradient" asChild>
                <Link to="/shop">Shop hardware</Link>
              </Button>
              <Button
                size="xl"
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white dark:border-white/20 dark:bg-white/5"
                asChild
              >
                <Link to={servicesCategory ? `/category/${servicesCategory.slug}` : "/shop"}>Explore services</Link>
              </Button>
            </motion.div>
            {/* No reviews yet: store rating hidden until a reviews feature exists
            <motion.p
              className="mt-8 flex items-center gap-2 text-sm text-white/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.35 }}
            >
              <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
              <span>
                <strong className="font-semibold text-white">{storeRating.average}</strong> out of 5 from{" "}
                {formatCount(storeRating.count)} shoppers
              </span>
            </motion.p>
            */}
          </div>

          {/* Product of the week, trailed by speed lines */}
          {product && (
          <div className="relative mx-auto w-full max-w-md lg:mr-0">
            <div aria-hidden className="pointer-events-none absolute inset-y-6 right-full mr-5 hidden w-44 lg:block xl:w-56">
              {lines.map((l, i) => (
                <motion.span
                  key={i}
                  className="absolute right-0 h-1.5 origin-right rounded-full bg-linear-to-l from-brand-light via-brand-light/60 to-transparent"
                  style={{ top: l.top, width: l.width }}
                  initial={{ scaleX: 0, opacity: 0 }}
                  animate={{ scaleX: [0, 1.08, 1], opacity: 1 }}
                  transition={{ duration: 0.9, ease, delay: l.delay, times: [0, 0.6, 1] }}
                />
              ))}
            </div>

            <motion.article
              aria-labelledby="potw-title"
              aria-roledescription={items.length > 1 ? "carousel" : undefined}
              className="relative rounded-3xl bg-card p-4 text-card-foreground shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] sm:p-5"
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease, delay: 0.15 }}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setPaused(false)}
            >
              <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={product.id}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: reduceMotion ? 0 : 0.35, ease }}
              >
              <div className="flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent/10 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-brand-accent-ink sm:px-3 sm:text-sm">
                  {index === 0 ? (
                    <>
                      <Flame className="size-4" aria-hidden /> Product of the week
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-4" aria-hidden /> Hand-picked
                    </>
                  )}
                </p>
                <div className="text-right" role="timer" aria-label={`Deal ends in ${t.days} days ${t.hours} hours ${t.minutes} minutes`}>
                  <p className="text-[11px] font-medium text-muted-foreground">Deal ends in</p>
                  <p className="font-price text-sm whitespace-nowrap tabular-nums" aria-hidden>
                    {t.days}d {pad2(t.hours)}:{pad2(t.minutes)}:{pad2(t.seconds)}
                  </p>
                </div>
              </div>

              <Link to={`/product/${product.slug}`} className="group mt-4 block">
                <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted">
                  <SmartImage
                    src={product.images[0]}
                    width={440}
                    alt={product.title}
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="eager"
                    fetchPriority="high"
                  />
                </div>
                <h2 id="potw-title" className="mt-4 text-xl leading-tight group-hover:text-primary">
                  {product.title}
                </h2>
              </Link>
              {/* <Rating value={product.rating} count={product.reviewCount} className="mt-2" /> */}
              <div className="mt-4 flex items-end justify-between gap-3">
                <Price price={product.price} compareAtPrice={product.compareAtPrice} size="lg" />
                <StockStatus product={product} />
              </div>
              <Button size="xl" variant="gradient" className="mt-4 w-full" onClick={() => buyNow(product)}>
                <Zap data-icon="inline-start" /> Buy now
              </Button>
              </motion.div>
              </AnimatePresence>
              {items.length > 1 && (
                <div className="mt-4 flex justify-center gap-1.5">
                  {items.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAt(i)}
                      aria-label={`Show ${item.title} (${i + 1} of ${items.length})`}
                      aria-current={i === index}
                      className="grid h-6 place-items-center px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className={`block h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/35"}`} />
                    </button>
                  ))}
                </div>
              )}
            </motion.article>
          </div>
          )}
        </div>
      </div>
    </section>
  )
}
