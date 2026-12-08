import { Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatCount } from "@/lib/format"

type RatingProps = {
  value: number
  count?: number
  size?: "sm" | "md"
  /** Show the number next to the stars */
  showValue?: boolean
  className?: string
}

/** Five stars with partial fill, plus an optional value and review count. */
export function Rating({ value, count, size = "sm", showValue = true, className }: RatingProps) {
  const star = size === "sm" ? "size-3.5" : "size-4.5"
  if (count === 0) {
    return <p className={cn("text-muted-foreground", size === "sm" ? "text-xs" : "text-sm", className)}>No reviews yet</p>
  }
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="relative flex" role="img" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
        <div className="flex text-line dark:text-white/15">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={cn(star, "fill-current")} />
          ))}
        </div>
        <div className="absolute inset-0 flex overflow-hidden text-amber-400" style={{ width: `${(value / 5) * 100}%` }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={cn(star, "shrink-0 fill-current")} />
          ))}
        </div>
      </div>
      {showValue && (
        <span className={cn("text-muted-foreground tabular-nums", size === "sm" ? "text-xs" : "text-sm")}>
          {value.toFixed(1)}
          {count !== undefined && <span aria-hidden> ({formatCount(count)})</span>}
          {count !== undefined && <span className="sr-only"> stars, {formatCount(count)} reviews</span>}
        </span>
      )}
    </div>
  )
}
