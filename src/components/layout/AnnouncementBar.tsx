import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, X } from "lucide-react"
import { useBusiness, type AnnouncementTone } from "@/lib/content"
import { cn } from "@/lib/utils"

const TONES: Record<AnnouncementTone, string> = {
  brand: "bg-brand-gradient text-white",
  night: "bg-night text-white",
  accent: "bg-brand-accent text-white",
  lavender: "bg-lavender text-brand-deep dark:bg-brand-deep/35 dark:text-white",
}

const DISMISSED_KEY = "maxxparcel-announcement-dismissed"

function readDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY)
  } catch {
    return null
  }
}

/** Optional strip above the header (Business settings). Closing it hides this message until the text changes. */
export function AnnouncementBar() {
  const business = useBusiness()
  const [dismissed, setDismissed] = useState(readDismissed)
  const text = business?.announcement_text?.trim()
  if (!business?.announcement_enabled || !text || dismissed === text) return null

  const link = business.announcement_link?.trim()
  const label = business.announcement_link_label?.trim() || "Learn more"
  const internal = link?.startsWith("/") && !link.startsWith("//")
  const linkClass = "inline-flex shrink-0 items-center gap-1 font-semibold underline-offset-4 hover:underline"

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, text)
    } catch {
      // Private mode: hide it for this visit only
    }
    setDismissed(text)
  }

  return (
    <div role="region" aria-label="Announcement" className={cn("relative text-sm", TONES[business.announcement_tone] ?? TONES.brand)}>
      <div className="mx-auto flex min-h-10 max-w-7xl items-center justify-center gap-x-3 gap-y-0.5 px-12 py-2 text-center max-sm:flex-col max-sm:text-[0.8125rem]">
        <p className="font-medium">{text}</p>
        {link &&
          (internal ? (
            <Link to={link} className={linkClass}>
              {label} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <a href={link} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {label} <ArrowRight className="size-3.5" aria-hidden />
            </a>
          ))}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close announcement"
        className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full opacity-75 transition-opacity hover:bg-black/10 hover:opacity-100 sm:right-4"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  )
}
