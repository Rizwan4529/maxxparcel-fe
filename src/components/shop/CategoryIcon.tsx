import {
  Camera,
  Code,
  Coins,
  Cpu,
  Gamepad2,
  Gem,
  Gift,
  Gpu,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Package,
  Palette,
  Shirt,
  Smartphone,
  Sparkles,
  Wrench,
  type LucideProps,
} from "lucide-react"

/** Icons the admin can pick for a category, by lucide-react name. */
const icons = {
  Camera,
  Code,
  Coins,
  Cpu,
  Gamepad2,
  Gem,
  Gift,
  Gpu,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Package,
  Palette,
  Shirt,
  Smartphone,
  Sparkles,
  Wrench,
}

export function CategoryIcon({ name, ...props }: { name: string } & LucideProps) {
  // Unknown or empty names fall back to the parcel icon
  const Icon = icons[name as keyof typeof icons] ?? Package
  return <Icon aria-hidden {...props} />
}
