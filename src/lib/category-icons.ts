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
} from "lucide-react"

/** Icons the admin can pick for a category, by lucide-react name (the name is what the API stores). */
export const CATEGORY_ICONS = {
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

export type CategoryIconName = keyof typeof CATEGORY_ICONS

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS) as CategoryIconName[]
