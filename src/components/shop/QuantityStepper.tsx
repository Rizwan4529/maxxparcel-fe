import { Minus, Plus, Trash2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"

type QuantityStepperProps = {
  value: number
  max: number
  onChange: (value: number) => void
  /** Min value the stepper allows. 0 shows a trash icon at 1 (removes the item). */
  min?: number
  size?: "sm" | "md" | "lg"
  label?: string
  className?: string
}

const sizes = {
  sm: { box: "h-8", btn: "size-8", icon: "size-3.5", text: "w-7 text-sm" },
  md: { box: "h-10", btn: "size-10", icon: "size-4", text: "w-9 text-[0.95rem]" },
  lg: { box: "h-11", btn: "size-11", icon: "size-[18px]", text: "w-10 text-base" },
}

export function QuantityStepper({ value, max, onChange, min = 0, size = "md", label = "Quantity", className }: QuantityStepperProps) {
  const s = sizes[size]
  const removes = min === 0 && value <= 1
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center justify-between rounded-btn border bg-background", s.box, className)}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={removes ? "Remove from cart" : "Decrease quantity"}
        className={cn(
          "grid shrink-0 place-items-center rounded-btn text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-40",
          s.btn,
        )}
      >
        {removes ? <Trash2 className={s.icon} /> : <Minus className={s.icon} />}
      </button>
      <span className={cn("relative overflow-hidden text-center font-semibold tabular-nums", s.text)} aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            className="block"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
        className={cn(
          "grid shrink-0 place-items-center rounded-btn text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-40",
          s.btn,
        )}
      >
        <Plus className={s.icon} />
      </button>
    </div>
  )
}
