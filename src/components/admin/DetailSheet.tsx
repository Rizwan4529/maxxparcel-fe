import type { ReactNode } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/**
 * A record opened from a list: slides in from the right (full width on phones) with a sticky title and an
 * optional sticky footer for the form's buttons.
 */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  wide,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  footer?: ReactNode
  wide?: boolean
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn("w-full gap-0 p-0 sm:max-w-lg", wide && "sm:max-w-2xl")}>
        <SheetHeader className="border-b px-6 py-5 pr-14">
          <SheetTitle className="font-heading text-xl font-extrabold">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t bg-card px-6 py-4">{footer}</div>}
      </SheetContent>
    </Sheet>
  )
}
