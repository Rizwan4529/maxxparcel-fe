import { useState } from "react"
import { Monitor, Smartphone } from "lucide-react"
import { cn } from "@/lib/utils"

export type EmailWidth = "desktop" | "phone"

/** Desktop / Phone switch for an email preview. */
export function EmailWidthToggle({ value, onChange }: { value: EmailWidth; onChange: (w: EmailWidth) => void }) {
  return (
    <div className="inline-flex rounded-xl border p-0.5" role="group" aria-label="Preview width">
      {(
        [
          ["desktop", Monitor, "Desktop"],
          ["phone", Smartphone, "Phone"],
        ] as const
      ).map(([key, Icon, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium", value === key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
        >
          <Icon className="size-3.5" aria-hidden /> {label}
        </button>
      ))}
    </div>
  )
}

/**
 * An email's HTML in a sandboxed frame that grows to its full height (also once its pictures load), at desktop or
 * phone width. Links open in a new tab.
 */
export function EmailFrame(props: FrameProps) {
  // A new frame per width, so the height is measured again from scratch
  return <Frame key={props.width} {...props} />
}

type FrameProps = {
  html: string
  title: string
  width: EmailWidth
  minHeight?: number
  /** Desktop width: an email reads at 680px, a website block uses the full width */
  desktop?: "email" | "full"
}

function Frame({ html, title, width, minHeight = 400, desktop = "email" }: FrameProps) {
  const [height, setHeight] = useState(minHeight)
  const doc = html.replace(/<head([^>]*)>/i, '<head$1><base target="_blank">')
  return (
    <iframe
      title={title}
      srcDoc={doc}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      scrolling="no"
      onLoad={(e) => {
        const d = e.currentTarget.contentDocument
        if (!d) return
        const measure = () => setHeight(Math.max(minHeight, Math.max(d.body?.scrollHeight ?? 0, d.documentElement.scrollHeight) + 8))
        measure()
        d.querySelectorAll("img").forEach((img) => img.addEventListener("load", measure, { once: true }))
      }}
      style={{ height }}
      className={cn("mx-auto block w-full rounded-xl border bg-white shadow-sm transition-[max-width] duration-300", width === "desktop" ? (desktop === "full" ? "max-w-full" : "max-w-[680px]") : "max-w-[375px]")}
    />
  )
}

/** The striped backdrop the email sits on, like a mail client's reading pane. */
export const emailBackdrop = "bg-[repeating-linear-gradient(45deg,var(--color-muted)_0_1px,transparent_1px_12px)]"
