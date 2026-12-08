import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { SearchBox } from "@/components/layout/SearchBox"
import { useUIStore } from "@/stores/ui"

/** Full-width search panel for small screens. */
export function MobileSearch() {
  const open = useUIStore((s) => s.searchOpen)
  const setOpen = useUIStore((s) => s.setSearchOpen)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="top" className="max-h-[85dvh] gap-0 rounded-b-3xl p-4 pt-12">
        <SheetTitle className="sr-only">Search</SheetTitle>
        <SheetDescription className="sr-only">Search products and services</SheetDescription>
        {open && <SearchBox autoFocus variant="panel" onDone={() => setOpen(false)} />}
      </SheetContent>
    </Sheet>
  )
}
