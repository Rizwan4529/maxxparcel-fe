import { Link } from "react-router-dom"
import { Clock, Lock, Mail, Phone } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { FacebookIcon, InstagramIcon, PaymentIcons, TikTokIcon, XIcon, YouTubeIcon } from "@/components/icons/PaymentIcons"
import { FooterNewsletter } from "@/components/layout/FooterNewsletter"
import { topCategories } from "@/data"
import { useBusiness } from "@/lib/content"
import { STORE } from "@/lib/store-config"

const linkClass = "text-sm text-white/65 transition-colors hover:text-white"
const headingClass = "mb-4 font-sans text-sm font-semibold tracking-normal"

const helpLinks = [
  { to: "/faq", label: "Help and FAQ" },
  { to: "/contact", label: "Contact us" },
  { to: "/shipping", label: "Shipping and delivery" },
  { to: "/returns", label: "Returns and refunds" },
  { to: "/blog", label: "Blog" },
]

export function SiteFooter() {
  const business = useBusiness()
  const physical = topCategories().filter((c) => c.type === "physical")
  const services = topCategories().filter((c) => c.type === "service")

  // Only the profiles the store has filled in (Business settings)
  const socials = [
    { label: "Instagram", href: business?.instagram_url, Icon: InstagramIcon },
    { label: "Facebook", href: business?.facebook_url, Icon: FacebookIcon },
    { label: "X", href: business?.x_url, Icon: XIcon },
    { label: "YouTube", href: business?.youtube_url, Icon: YouTubeIcon },
    { label: "TikTok", href: business?.tiktok_url, Icon: TikTokIcon },
  ].filter((s): s is typeof s & { href: string } => Boolean(s.href))

  const phone = business?.phone || STORE.supportPhone

  return (
    <footer className="bg-ink text-white">
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-10 sm:px-6 md:grid-cols-[1fr_minmax(0,440px)] md:items-center lg:px-8">
          <div>
            <h2 className="text-xl text-white sm:text-2xl">Get the weekly drop</h2>
            <p className="mt-1 text-sm text-white/65">New stock, price drops and auctions in one short email. Unsubscribe any time.</p>
          </div>
          <FooterNewsletter />
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr] lg:px-8">
        <div className="col-span-2 space-y-5 md:col-span-3 lg:col-span-1">
          <Link to="/" aria-label="Maxxparcel home" className="inline-block">
            <Logo tone="dark" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-white/65">
            PC parts, laptops and gear, plus websites and design from our own studio. One cart, one checkout.
          </p>
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Follow Maxxparcel">
              {socials.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Maxxparcel on ${label}`}
                    className="grid size-10 place-items-center rounded-full bg-white/8 text-white/80 transition-colors hover:bg-primary hover:text-white"
                  >
                    <Icon className="size-[18px]" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Shop">
          <h2 className={headingClass}>Shop</h2>
          <ul className="space-y-2.5">
            <li>
              <Link to="/shop" className={linkClass}>All products</Link>
            </li>
            <li>
              <Link to="/auctions" className={linkClass}>Auctions</Link>
            </li>
            {physical.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className={linkClass}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Services and account">
          <h2 className={headingClass}>Services</h2>
          <ul className="space-y-2.5">
            {services.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className={linkClass}>{c.name}</Link>
              </li>
            ))}
          </ul>
          <h2 className={`mt-8 ${headingClass}`}>Your account</h2>
          <ul className="space-y-2.5">
            <li><Link to="/account?tab=orders" className={linkClass}>Orders</Link></li>
            <li><Link to="/account?tab=wishlist" className={linkClass}>Wishlist</Link></li>
            <li><Link to="/cart" className={linkClass}>Cart</Link></li>
          </ul>
        </nav>

        <nav aria-label="Help">
          <h2 className={headingClass}>Help</h2>
          <ul className="space-y-2.5">
            {helpLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className={linkClass}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="col-span-2 md:col-span-1">
          <h2 className={headingClass}>Customer care</h2>
          <ul className="space-y-3 text-sm text-white/65">
            <li>
              <a href={`mailto:${STORE.supportEmail}`} className="inline-flex items-center gap-2.5 break-all hover:text-white">
                <Mail className="size-4 shrink-0 text-brand-light" aria-hidden /> {STORE.supportEmail}
              </a>
            </li>
            <li>
              <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="inline-flex items-center gap-2.5 hover:text-white">
                <Phone className="size-4 shrink-0 text-brand-light" aria-hidden /> {phone}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="mt-0.5 size-4 shrink-0 text-brand-light" aria-hidden /> {business?.support_hours || "Monday to Friday, 9am to 6pm"}
            </li>
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-white/65">
            {Number.isFinite(STORE.freeShippingThreshold) && <>Free shipping on hardware orders over ${STORE.freeShippingThreshold}. </>}
            {STORE.returnDays}-day returns on physical products.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
            <p>© {new Date().getFullYear()} Maxxparcel. All rights reserved.</p>
            <Link to="/terms" className="transition-colors hover:text-white">Terms</Link>
            <Link to="/privacy" className="transition-colors hover:text-white">Privacy</Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-white/50">
              <Lock className="size-3.5" aria-hidden /> Secure checkout with Stripe
            </span>
            <PaymentIcons />
          </div>
        </div>
      </div>
    </footer>
  )
}
