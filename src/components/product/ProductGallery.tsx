import { useCallback, useState, useSyncExternalStore, type MouseEvent } from "react"
import useEmblaCarousel from "embla-carousel-react"
import { ChevronLeft, ChevronRight, Rotate3d, ZoomIn } from "lucide-react"
import type { Product } from "@/data/types"
import { discountPercent } from "@/data"
import { imageAt } from "@/data/unsplash"
import { ProductBadges } from "@/components/shop/ProductBadges"
import { SpinViewer } from "@/components/product/SpinViewer"
import { useCoinSpin } from "@/hooks/use-coin-spin"
import { cn } from "@/lib/utils"

/**
 * Product images: swipe on touch screens, zoom that follows the cursor on
 * hover, thumbnails and arrow buttons for everyone.
 */
export function ProductGallery({ product }: { product: Product }) {
  // Only touch and pen drag the slides; mice use hover zoom instead
  const [emblaRef, api] = useEmblaCarousel({
    loop: product.images.length > 1,
    watchDrag: (_api, evt) => (evt as PointerEvent).pointerType !== "mouse",
  })
  const subscribe = useCallback(
    (notify: () => void) => {
      api?.on("select", notify)
      return () => {
        api?.off("select", notify)
      }
    },
    [api],
  )
  const selected = useSyncExternalStore(subscribe, () => api?.selectedScrollSnap() ?? 0, () => 0)

  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }

  const off = discountPercent(product)
  const count = product.images.length
  // Coins get a turning 360° view as an extra gallery mode, and open on it when coins spin on screen (the store's
  // setting, or the coin's own)
  const { mode: spinMode, loaded: spinLoaded } = useCoinSpin(product.spin?.settings)
  const canSpin = Boolean(product.spin) && spinLoaded && spinMode !== "off"
  const [view, setView] = useState<"spin" | "photos" | null>(null)
  const showSpin = canSpin && (view ?? (spinMode === "auto" ? "spin" : "photos")) === "spin"
  const show = (i: number) => {
    setView("photos")
    api?.scrollTo(i)
  }

  return (
    <div className="space-y-3">
      <div className="group relative overflow-hidden rounded-3xl border bg-card shadow-soft">
        <div ref={emblaRef} className="overflow-hidden" aria-roledescription="carousel" aria-label={`${product.title} images`}>
          <div className="flex touch-pan-y">
            {product.images.map((src, i) => (
              <div
                key={src}
                className="relative aspect-[4/3] min-w-0 shrink-0 grow-0 basis-full overflow-hidden bg-muted"
                role="group"
                aria-roledescription="slide"
                aria-label={`Image ${i + 1} of ${count}`}
                onMouseMove={onMove}
                onMouseLeave={() => setZoom(null)}
              >
                <img
                  src={imageAt(src, 1400)}
                  srcSet={`${imageAt(src, 700)} 700w, ${imageAt(src, 1400)} 1400w, ${imageAt(src, 2000)} 2000w`}
                  sizes="(min-width: 1024px) 600px, 100vw"
                  alt={i === 0 ? product.title : `${product.title}, view ${i + 1}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  draggable={false}
                  className="size-full object-cover transition-transform duration-200 ease-out [@media(hover:hover)]:cursor-zoom-in"
                  style={
                    zoom && i === selected
                      ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` }
                      : undefined
                  }
                />
              </div>
            ))}
          </div>
        </div>

        {showSpin && product.spin && <SpinViewer spin={product.spin} title={product.title} className="absolute inset-0 z-20" />}

        <div className={cn("pointer-events-none absolute inset-x-4 top-4 flex items-start justify-between", showSpin && "hidden")}>
          <div className="flex flex-col items-start gap-1.5">
            {off > 0 && (
              <span className="rounded-full bg-brand-gradient px-3 py-1.5 font-price text-sm leading-none text-white shadow-glow">
                -{off}%
              </span>
            )}
            <ProductBadges badges={product.badges} />
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur transition-opacity group-hover:opacity-0 [@media(hover:hover)]:flex">
            <ZoomIn className="size-3.5" aria-hidden /> Hover to zoom
          </span>
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => api?.scrollPrev()}
              aria-label="Previous image"
              className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition-opacity hover:bg-white [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => api?.scrollNext()}
              aria-label="Next image"
              className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition-opacity hover:bg-white [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
            >
              <ChevronRight className="size-5" />
            </button>
            {/* Dots (touch screens) */}
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 [@media(hover:hover)]:hidden" aria-hidden>
              {product.images.map((_, i) => (
                <span
                  key={i}
                  className={cn("h-1.5 rounded-full bg-white transition-all", i === selected ? "w-5" : "w-1.5 opacity-60")}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {(count > 1 || canSpin) && (
        <div className="flex gap-3 overflow-x-auto" role="group" aria-label="Choose image">
          {product.images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => show(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={!showSpin && i === selected}
              className={cn(
                "size-20 shrink-0 overflow-hidden rounded-xl border-2 bg-muted transition-all sm:size-24",
                !showSpin && i === selected ? "border-primary shadow-soft" : "border-transparent opacity-60 hover:opacity-100",
              )}
            >
              <img src={imageAt(src, 200)} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
          {canSpin && (
            <button
              type="button"
              onClick={() => setView("spin")}
              aria-label="Show the 360° view"
              aria-current={showSpin}
              className={cn(
                "grid size-20 shrink-0 place-items-center rounded-xl border-2 bg-secondary text-primary transition-all sm:size-24",
                showSpin ? "border-primary shadow-soft" : "border-transparent hover:border-primary/40",
              )}
            >
              <span className="flex flex-col items-center gap-1 text-xs font-bold">
                <Rotate3d className="size-6" aria-hidden />
                360°
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
