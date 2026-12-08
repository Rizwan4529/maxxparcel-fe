import { cn } from "@/lib/utils"
import logo from "@/assets/brand/maxxparcel-logo.svg"
import logoWhite from "@/assets/brand/maxxparcel-logo-white.svg"
import icon from "@/assets/brand/maxxparcel-icon.svg"
import iconWhite from "@/assets/brand/maxxparcel-icon-white.svg"

type LogoProps = {
  /** "full" shows box + wordmark, "icon" shows the box and speed lines only. */
  variant?: "full" | "icon"
  /**
   * "auto" swaps to the white logo in dark mode. Use "light" on light
   * backgrounds and "dark" on dark or purple backgrounds.
   */
  tone?: "auto" | "light" | "dark"
  className?: string
}

/**
 * Maxxparcel logo. Brand rules: keep clear space of at least the "M" height,
 * never recolour, stretch or add effects. Size it with height only.
 */
export function Logo({ variant = "full", tone = "auto", className }: LogoProps) {
  const dark = variant === "full" ? logoWhite : iconWhite
  const light = variant === "full" ? logo : icon
  const size = variant === "full" ? "h-8 w-auto" : "h-8 w-8"

  if (tone === "light") return <img src={light} alt="Maxxparcel" className={cn(size, className)} />
  if (tone === "dark") return <img src={dark} alt="Maxxparcel" className={cn(size, className)} />

  return (
    <>
      <img src={light} alt="Maxxparcel" className={cn(size, "dark:hidden", className)} />
      <img src={dark} alt="Maxxparcel" className={cn(size, "hidden dark:block", className)} />
    </>
  )
}
