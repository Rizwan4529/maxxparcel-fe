import { Link } from "react-router-dom"
import { Clock, Lock, Mail, Phone } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { InstagramIcon, LinkedInIcon, PaymentIcons, XIcon, YouTubeIcon } from "@/components/icons/PaymentIcons"
import { topCategories } from "@/data"
import { STORE } from "@/lib/store-config"

const socials = [
  { label: "Instagram", href: "https://instagram.com", Icon: InstagramIcon },
  { label: "X", href: "https://x.com", Icon: XIcon },
  { label: "YouTube", href: "https://youtube.com", Icon: YouTubeIcon },
  { label: "LinkedIn", href: "https://linkedin.com", Icon: LinkedInIcon },
]

const linkClass = "text-sm text-white/65 transition-colors hover:text-white"

export function SiteFooter() {
  const physical = topCategories().filter((c) => c.type === "physical")
  const services = topCategories().filter((c) => c.type === "service")

  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
        <div className="space-y-5">
          <Link to="/" aria-label="Maxxparcel home" className="inline-block">
            <Logo tone="dark" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-white/65">
            PC parts, laptops and gear, plus websites and design from our own studio. One cart, one checkout.
          </p>
          <ul className="flex gap-2" aria-label="Follow Maxxparcel">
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
        </div>

        <nav aria-label="Shop">
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Shop</h2>
          <ul className="space-y-2.5">
            <li>
              <Link to="/shop" className={linkClass}>All products</Link>
            </li>
            {physical.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className={linkClass}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Services and account">
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Services</h2>
          <ul className="space-y-2.5">
            {services.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className={linkClass}>{c.name}</Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 mb-4 font-sans text-sm font-semibold tracking-normal">Your account</h2>
          <ul className="space-y-2.5">
            <li><Link to="/account" className={linkClass}>Orders</Link></li>
            <li><Link to="/account?tab=wishlist" className={linkClass}>Wishlist</Link></li>
            <li><Link to="/cart" className={linkClass}>Cart</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Customer care</h2>
          <ul className="space-y-3 text-sm text-white/65">
            <li>
              <a href={`mailto:${STORE.supportEmail}`} className="inline-flex items-center gap-2.5 hover:text-white">
                <Mail className="size-4 text-brand-light" aria-hidden /> {STORE.supportEmail}
              </a>
            </li>
            <li>
              <a href={`tel:${STORE.supportPhone.replace(/[^+\d]/g, "")}`} className="inline-flex items-center gap-2.5 hover:text-white">
                <Phone className="size-4 text-brand-light" aria-hidden /> {STORE.supportPhone}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock className="size-4 text-brand-light" aria-hidden /> Live chat and phone, 24/7
            </li>
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-white/65">
            Free shipping on hardware orders over ${STORE.freeShippingThreshold}. {STORE.returnDays}-day returns on
            physical products.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <p className="text-xs text-white/50">© {new Date().getFullYear()} Maxxparcel. All rights reserved.</p>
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
