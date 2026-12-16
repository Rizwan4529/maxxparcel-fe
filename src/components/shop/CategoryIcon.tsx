import { Package, type LucideProps } from "lucide-react"
import { CATEGORY_ICONS } from "@/lib/category-icons"

export function CategoryIcon({ name, ...props }: { name: string } & LucideProps) {
  // Unknown or empty names fall back to the parcel icon
  const Icon = CATEGORY_ICONS[name as keyof typeof CATEGORY_ICONS] ?? Package
  return <Icon aria-hidden {...props} />
}
