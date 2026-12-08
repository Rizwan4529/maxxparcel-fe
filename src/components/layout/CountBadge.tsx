import { AnimatePresence, motion } from "framer-motion"
import { cn } from "@/lib/utils"

/** Small count bubble that pops whenever the number changes. */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <motion.span
          key={count}
          aria-hidden
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 600, damping: 18 }}
          className={cn(
            "absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1 text-[11px] leading-none font-bold text-white ring-2 ring-background",
            className,
          )}
        >
          {count > 99 ? "99+" : count}
        </motion.span>
      )}
    </AnimatePresence>
  )
}
