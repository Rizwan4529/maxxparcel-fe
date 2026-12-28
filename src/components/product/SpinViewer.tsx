import { Hand } from "lucide-react"
import type { ProductSpin } from "@/data/types"
import { SpinCanvas } from "@/components/spin/SpinCanvas"
import { SPIN_BACKDROP } from "@/components/spin/SpinCardMedia"
import { useCoinSpin } from "@/hooks/use-coin-spin"
import { cn } from "@/lib/utils"

/** The product page's 360° view: spins by itself, and turns in any direction when dragged. */
export function SpinViewer({ spin, title, className }: { spin: ProductSpin; title: string; className?: string }) {
  const { settings } = useCoinSpin(spin.settings)
  return (
    <div className={cn("isolate size-full overflow-hidden", SPIN_BACKDROP, className)}>
      <SpinCanvas photos={spin} settings={settings} title={title} />
      <span className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-ink backdrop-blur">
        <Hand className="size-3.5" aria-hidden /> Drag to turn
      </span>
    </div>
  )
}
