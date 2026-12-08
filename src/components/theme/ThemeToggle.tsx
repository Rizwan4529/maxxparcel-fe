import { AnimatePresence, motion } from "framer-motion"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "@/components/theme/theme-context"
import { cn } from "@/lib/utils"

/** Light / dark switch. Dark mode uses the brand ink #0B1020. */
export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === "dark"
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      className={cn(
        "inline-flex items-center gap-3 rounded-btn transition-colors hover:bg-accent hover:text-accent-foreground",
        withLabel ? "h-11 w-full px-3 text-[0.95rem] font-medium" : "size-11 justify-center",
        className,
      )}
    >
      <span className="relative grid size-5 place-items-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={dark ? "moon" : "sun"}
            initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 grid place-items-center"
          >
            {dark ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
          </motion.span>
        </AnimatePresence>
      </span>
      {withLabel && <span>{dark ? "Dark mode" : "Light mode"}</span>}
    </button>
  )
}
