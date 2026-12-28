import { useEffect } from "react"
import { useBlocker } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/**
 * Asks before a form with unsaved changes closes, however it's closed: the phone's Back button, the X, Cancel, a tap
 * outside or Escape all end in a navigation, which is held until the person chooses. Navigating with the state
 * { saved: true } lets a finished save through.
 */
export function LeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname && !(nextLocation.state as { saved?: boolean } | null)?.saved)

  // Closing or reloading the tab gets the browser's own question
  useEffect(() => {
    if (!when) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [when])

  return (
    <Dialog open={blocker.state === "blocked"} onOpenChange={(open) => !open && blocker.reset?.()}>
      <DialogContent showCloseButton={false} className="rounded-2xl p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg">Leave without saving?</DialogTitle>
          <DialogDescription>What you've typed and any photos you added here will be lost.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <Button variant="outline" size="lg" onClick={() => blocker.proceed?.()}>
            Leave
          </Button>
          <Button size="lg" onClick={() => blocker.reset?.()}>
            Keep editing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
