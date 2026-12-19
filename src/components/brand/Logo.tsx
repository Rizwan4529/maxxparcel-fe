import { cn } from "@/lib/utils"
import logo from "@/assets/brand/maxxparcel-logo.webp"
import logoWhite from "@/assets/brand/maxxparcel-logo-white.webp"
import icon from "@/assets/brand/maxxparcel-icon.webp"
import iconWhite from "@/assets/brand/maxxparcel-icon-white.webp"

type LogoProps = {
  /** "full" shows box + wordmark, "icon" shows the box and speed lines only. */
  variant?: "full" | "icon"
  /**
   * "auto" swaps to the glowing logo in dark mode. Use "light" on light
   * backgrounds and "dark" on dark or purple backgrounds.
   */
  tone?: "auto" | "light" | "dark"
  className?: string
}

/** Intrinsic sizes of the files, so the browser reserves the space before they load */
const SIZES = { full: { width: 598, height: 128 }, icon: { width: 177, height: 128 } }

/**
 * Maxxparcel logo. Brand rules: keep clear space of at least the "M" height,
 * never recolour, stretch or add effects. Size it with height only.
 */
export function Logo({ variant = "full", tone = "auto", className }: LogoProps) {
  const dark = variant === "full" ? logoWhite : iconWhite
  const light = variant === "full" ? logo : icon
  const img = { alt: "Maxxparcel", ...SIZES[variant], decoding: "async" as const }
  const size = "h-8 w-auto object-contain"

  if (tone === "light") return <img src={light} {...img} className={cn(size, className)} />
  if (tone === "dark") return <img src={dark} {...img} className={cn(size, className)} />

  return (
    <>
      <img src={light} {...img} className={cn(size, "dark:hidden", className)} />
      <img src={dark} {...img} className={cn(size, "hidden dark:block", className)} />
    </>
  )
}
