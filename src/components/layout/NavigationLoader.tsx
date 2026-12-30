import { useLocation, useNavigation } from "react-router-dom"
import { ParcelLoader } from "@/components/brand/ParcelLoader"

/**
 * Covers the current page while the next one loads (the router keeps the old page up until then). Put it in a
 * `relative` box around the page, so the header and menus stay usable. Filters and tabs, which only change the
 * part after "?", don't show it.
 */
export function NavigationLoader() {
  const { pathname } = useLocation()
  const next = useNavigation().location
  if (!next || next.pathname === pathname) return null
  return (
    <div className="pl-wait pointer-events-none absolute inset-0 z-20 bg-background">
      <div className="sticky top-16 grid h-[calc(100dvh-4rem)] max-h-full place-items-center">
        <ParcelLoader />
      </div>
    </div>
  )
}
