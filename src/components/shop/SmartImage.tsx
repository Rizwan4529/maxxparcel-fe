import { useState, type ImgHTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import { imageAt } from "@/data/unsplash"

type SmartImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string
  /** Rendered width in CSS px, used to pick an Unsplash size (2x for sharp screens). */
  width: number
}

/** Responsive image that shows a shimmer skeleton until it has loaded. */
export function SmartImage({ src, width, className, alt = "", ...props }: SmartImageProps) {
  const [loaded, setLoaded] = useState(false)
  return (
    <>
      {!loaded && <span aria-hidden className="absolute inset-0 animate-pulse bg-muted" />}
      <img
        src={imageAt(src, width * 2)}
        srcSet={`${imageAt(src, width)} 1x, ${imageAt(src, width * 2)} 2x`}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn("transition-opacity duration-500", loaded ? "opacity-100" : "opacity-0", className)}
        {...props}
      />
    </>
  )
}
