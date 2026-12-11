import { Link } from "react-router-dom"
import { Check, Clock } from "lucide-react"
import { bestSellers, topCategories } from "@/data"
import { imageAt, unsplash } from "@/data/unsplash"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/shop/Reveal"
import { formatPrice } from "@/lib/format"

const promises = ["Fixed price, agreed up front", "Updates every few days", "Launch support included"]

export function ServicesBanner() {
  // The three best-selling services, and the first service category for "Get started"
  const services = bestSellers().filter((p) => p.type === "service").slice(0, 3)
  const servicesCategory = topCategories().find((c) => c.type === "service")
  if (services.length === 0) return null

  return (
    <section aria-labelledby="services-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-[28px] bg-night text-white">
          <img
            src={unsplash("1547658719-da2b51169166", 1600)}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-20 size-full object-cover opacity-25"
          />
          <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-night via-night/90 to-night/40" />
          <div aria-hidden className="absolute -right-20 -bottom-32 -z-10 size-96 rounded-full bg-brand-accent/40 blur-[110px]" />

          <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:p-14">
            <div>
              <p className="mb-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-brand-light">
                Maxxparcel Studio
              </p>
              <h2 id="services-title" className="text-3xl leading-tight text-balance sm:text-4xl">
                Need a website that sells? Our studio builds it for you.
              </h2>
              <p className="mt-4 max-w-lg text-white/70">
                Landing pages, business sites and full online stores, designed and built by the team that runs this
                store. Pay at checkout like any other product.
              </p>
              <ul className="mt-6 space-y-2.5">
                {promises.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 text-sm text-white/85">
                    <span className="grid size-5 place-items-center rounded-full bg-success/90">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Button size="xl" variant="gradient" className="mt-8" asChild>
                <Link to={servicesCategory ? `/category/${servicesCategory.slug}` : "/shop?type=service"}>Get started</Link>
              </Button>
            </div>

            <ul className="space-y-3">
              {services.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/product/${s.slug}`}
                    className="group flex items-center gap-4 rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/14"
                  >
                    <img src={imageAt(s.images[0], 200)} alt="" className="size-16 shrink-0 rounded-xl object-cover sm:size-20" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold group-hover:text-brand-light">{s.title}</p>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/60">
                        {s.deliveryTime && (
                          <>
                            <Clock className="size-3.5" aria-hidden /> Delivered in {s.deliveryTime}
                          </>
                        )}
                      </p>
                    </div>
                    <p className="text-right">
                      <span className="block text-xs text-white/60">From</span>
                      <span className="font-price text-lg">{formatPrice(s.price)}</span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
