import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** A card-shaped frame for simple payment method marks. */
function Card({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <li
      className={cn("grid h-8 w-12 place-items-center rounded-md bg-white shadow-sm ring-1 ring-black/5", className)}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 48 32" className="h-full w-full" aria-hidden>
        {children}
      </svg>
    </li>
  )
}

export function PaymentIcons({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Accepted payment methods">
      <Card label="Visa">
        <text x="24" y="21" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="900" fontStyle="italic" fill="#1a1f71">
          VISA
        </text>
      </Card>
      <Card label="Mastercard">
        <circle cx="19.5" cy="16" r="8" fill="#eb001b" />
        <circle cx="28.5" cy="16" r="8" fill="#f79e1b" />
        <path d="M24 9.4a8 8 0 0 1 0 13.2a8 8 0 0 1 0-13.2z" fill="#ff5f00" />
      </Card>
      <Card label="American Express" className="bg-[#1f72cd]">
        <text x="24" y="20" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="900" fill="#fff">
          AMEX
        </text>
      </Card>
      <Card label="Apple Pay">
        <path
          d="M12.6 11.3c.5-.6.8-1.4.7-2.2-.7 0-1.6.5-2.1 1.1-.5.5-.9 1.4-.8 2.2.8.1 1.6-.4 2.2-1.1zm.7 1.1c-1.2-.1-2.2.7-2.8.7-.6 0-1.4-.6-2.4-.6-1.2 0-2.3.7-3 1.8-1.3 2.2-.3 5.5.9 7.3.6.9 1.3 1.8 2.3 1.8.9 0 1.3-.6 2.4-.6s1.4.6 2.4.6 1.6-.9 2.2-1.8c.7-1 1-2 1-2.1 0 0-1.9-.7-1.9-2.9 0-1.8 1.5-2.7 1.6-2.7-.9-1.3-2.2-1.4-2.7-1.5z"
          fill="#000"
        />
        <text x="31" y="20.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="600" fill="#000">
          Pay
        </text>
      </Card>
      <Card label="Google Pay">
        <text x="13" y="20.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fontWeight="700">
          <tspan fill="#4285f4">G</tspan>
        </text>
        <text x="30" y="20.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="600" fill="#5f6368">
          Pay
        </text>
      </Card>
      <Card label="Stripe" className="bg-[#635bff]">
        <text x="24" y="20.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#fff">
          stripe
        </text>
      </Card>
    </ul>
  )
}

type SocialProps = { className?: string }

export function InstagramIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function XIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.36 5.77L17.75 3zm-1.08 16.2h1.7L7.4 4.73H5.58l11.09 14.47z" />
    </svg>
  )
}

export function YouTubeIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2C1.1 8.9 1.1 12 1.1 12s0 3.1.4 4.8a2.8 2.8 0 0 0 2 2c1.7.4 8.5.4 8.5.4s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM9.8 15.1V8.9l5.7 3.1-5.7 3.1z" />
    </svg>
  )
}

export function LinkedInIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11.5H3V9.75zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.76-2.05 4.02 0 4.76 2.6 4.76 6v5.95h-4v-5.27c0-1.26-.02-2.88-1.76-2.88-1.76 0-2.03 1.37-2.03 2.79v5.36h-4V9.75z" />
    </svg>
  )
}

export function FacebookIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.6h2.56l.38-2.97H13.5V8.54c0-.86.24-1.45 1.47-1.45h1.57V4.44a21 21 0 0 0-2.29-.12c-2.27 0-3.82 1.38-3.82 3.93v2.18H7.87v2.97h2.56V21h3.07z" />
    </svg>
  )
}

export function TikTokIcon({ className }: SocialProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3a7 7 0 0 1-3.9-1.2v6.1A5.8 5.8 0 1 1 10.8 9v3.1a2.8 2.8 0 1 0 2.8 2.8V3h3z" />
    </svg>
  )
}
