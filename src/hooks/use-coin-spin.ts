import { useEffect, useMemo, useState, useSyncExternalStore, type RefObject } from "react"
import { resolveSpin } from "@/lib/coin-spin"
import { useBusiness, useBusinessLoaded } from "@/lib/content"

/** How a coin spins on the site: the store's mode and look (Settings, Spinning coins) with the coin's own on top. */
export function useCoinSpin(own: Record<string, unknown> | null | undefined) {
  const business = useBusiness()
  const loaded = useBusinessLoaded()
  const spin = useMemo(
    () => resolveSpin(business?.coin_spin_mode, business?.coin_spin_settings, own),
    [business?.coin_spin_mode, business?.coin_spin_settings, own],
  )
  return { ...spin, loaded }
}

/** Whether the element is (nearly) on screen. */
export function useInView(ref: RefObject<HTMLElement | null>, rootMargin = "0px") {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, rootMargin])
  return inView
}

/** The side of the largest square that fits in the element, in whole CSS px. */
export function useSquareSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(() => setSize(Math.floor(Math.min(element.clientWidth, element.clientHeight))))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}

const onVisibility = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify)
  return () => document.removeEventListener("visibilitychange", notify)
}

/** Whether the browser tab is visible (spins stop in background tabs). */
export const usePageVisible = () =>
  useSyncExternalStore(
    onVisibility,
    () => !document.hidden,
    () => true,
  )

/** Canvas pixels per CSS px: sharp on phones without drawing 3x as many pixels */
export const spinPixelRatio = () => Math.min(1.5, Math.max(1, window.devicePixelRatio || 1))
