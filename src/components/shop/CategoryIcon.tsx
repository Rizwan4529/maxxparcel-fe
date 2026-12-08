import { Code, Cpu, Gpu, Keyboard, Laptop, Palette, type LucideProps } from "lucide-react"
import type { Category } from "@/data/types"

const icons = { Code, Cpu, Gpu, Keyboard, Laptop, Palette }

export function CategoryIcon({ name, ...props }: { name: Category["icon"] } & LucideProps) {
  const Icon = icons[name]
  return <Icon aria-hidden {...props} />
}
