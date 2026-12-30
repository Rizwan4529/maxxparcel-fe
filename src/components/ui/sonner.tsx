import { useEffect, useState, type ComponentType } from "react"
import { useTheme } from "@/components/theme/theme-context"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheck, Info, Loader2, OctagonAlert, TriangleAlert, X } from "lucide-react"

/** The tinted square on the left of every toast; its colour follows the toast's status (index.css, .mxp-toast). */
export function ToastIcon({ Icon, spin }: { Icon: ComponentType<{ className?: string; strokeWidth?: number }>; spin?: boolean }) {
  return (
    <span className="mxp-toast-icon" aria-hidden>
      <Icon className={spin ? "size-4.5 animate-spin" : "size-4.5"} strokeWidth={2.25} />
    </span>
  )
}

/**
 * Where the visible header ends (the storefront's is taller than the admin's, and the announcement bar scrolls
 * away), so toasts never cover the bell, profile or cart buttons.
 */
function useHeaderBottom() {
  const [bottom, setBottom] = useState(72)
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const header = document.querySelector("header")
      setBottom(header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    // A new page can bring another header
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      observer.disconnect()
    }
  }, [])
  return bottom
}

/**
 * The store's toasts: one white card for every status (a tinted icon and a thin status line carry the colour,
 * text stays ink), top right below the header on computers, full width below the header on phones,
 * in front of open dialogs. Timings are in lib/toast.tsx; screens use `toast` from there.
 */
const Toaster = (props: ToasterProps) => {
  const { theme } = useTheme()
  const headerBottom = useHeaderBottom()

  return (
    <Sonner
      theme={theme}
      position="top-right"
      // 20px below the header on computers, 8px below it on phones (the header already includes the safe area)
      offset={{ top: headerBottom + 20, right: 20 }}
      mobileOffset={{ top: Math.max(headerBottom, 0) + 8, left: 12, right: 12 }}
      visibleToasts={3}
      closeButton
      gap={10}
      className="mxp-toaster"
      icons={{
        success: <ToastIcon Icon={CircleCheck} />,
        info: <ToastIcon Icon={Info} />,
        warning: <ToastIcon Icon={TriangleAlert} />,
        error: <ToastIcon Icon={OctagonAlert} />,
        loading: <ToastIcon Icon={Loader2} spin />,
        close: <X className="size-4" strokeWidth={2.25} />,
      }}
      toastOptions={{
        duration: 4000,
        unstyled: true,
        classNames: {
          toast: "mxp-toast",
          content: "mxp-toast-content",
          title: "mxp-toast-title",
          description: "mxp-toast-description",
          icon: "mxp-toast-icon-slot",
          closeButton: "mxp-toast-close",
          actionButton: "mxp-toast-action",
          cancelButton: "mxp-toast-cancel",
          default: "mxp-toast-default",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
