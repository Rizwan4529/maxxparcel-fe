import { ArrowUpDown } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SORT_OPTIONS, type SortKey } from "@/lib/shop-filters"
import { cn } from "@/lib/utils"

export function SortSelect({ value, onChange, className }: { value: SortKey; onChange: (v: SortKey) => void; className?: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SortKey)}>
      <SelectTrigger aria-label="Sort products" className={cn("h-10! min-w-52 rounded-btn bg-card", className)}>
        <ArrowUpDown className="size-4 text-muted-foreground" aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {SORT_OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
