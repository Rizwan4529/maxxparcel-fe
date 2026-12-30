import { ParcelLoader } from "@/components/brand/ParcelLoader"

/** Stands in for a whole page while its code or its data loads. Fills the screen, so the footer doesn't jump. */
export function PageFallback() {
  return (
    <div className="grid min-h-[calc(100dvh-8rem)] place-items-center" aria-busy="true">
      <ParcelLoader />
    </div>
  )
}
