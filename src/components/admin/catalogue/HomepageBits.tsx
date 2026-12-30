import { Link } from "react-router-dom"
import { House } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { P } from "@/lib/admin/permissions"

/** "Homepage #3": the product's place in the homepage hero (1 = product of the week) */
export function HomepageBadge({ position }: { position: number | null | undefined }) {
  if (!position) return null
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap text-primary"
      title={position === 1 ? "First in the homepage hero: the product of the week" : `Position ${position} in the homepage hero`}
    >
      <House className="size-3" aria-hidden />
      Homepage #{position}
    </span>
  )
}

/** Opens Settings > Homepage, where the hero order and every homepage list are */
export function HomepageButton() {
  return (
    <PermissionGate permission={P.readBusiness} fallback={null}>
      <Button size="xl" variant="outline" asChild>
        <Link to="/admin/settings?tab=homepage">
          <House data-icon="inline-start" /> Homepage
        </Link>
      </Button>
    </PermissionGate>
  )
}
