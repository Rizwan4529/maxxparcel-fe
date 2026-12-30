import { useState } from "react"
import { Check, Code2, Copy, Eye, Maximize2, X } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { EmailFrame, EmailWidthToggle, emailBackdrop, type EmailWidth } from "@/components/admin/EmailFrame"
import { copyText } from "@/lib/admin/embedder"
import { cn } from "@/lib/utils"

type View = "preview" | "code"

/** Copies the HTML and shows a tick for a moment. */
export function CopyHtmlButton({ html, label = "Copy code", size = "lg" }: { html: string; label?: string; size?: "sm" | "lg" | "xl" }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      onClick={() =>
        copyText(html).then(
          () => {
            setCopied(true)
            toast.success("HTML copied")
            window.setTimeout(() => setCopied(false), 1800)
          },
          () => toast.error("Couldn't copy. Select the code and copy it instead"),
        )
      }
    >
      {copied ? <Check data-icon="inline-start" className="text-success" /> : <Copy data-icon="inline-start" />}
      {copied ? "Copied" : label}
    </Button>
  )
}

/** The code, monospace, editable when onChange is given. */
function CodeArea({ value, onChange, className }: { value: string; onChange?: (html: string) => void; className?: string }) {
  return (
    <textarea
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      readOnly={!onChange}
      spellCheck={false}
      aria-label="HTML code"
      className={cn(
        "block w-full resize-none rounded-xl bg-night p-4 font-mono text-[12.5px] leading-relaxed text-white/90 outline-none selection:bg-primary/40 focus-visible:ring-3 focus-visible:ring-primary/40",
        className,
      )}
    />
  )
}

/**
 * HTML made in the embedder: a live preview (desktop or phone width, sandboxed so its styles and links stay inside)
 * and the code, which can be edited; full screen puts the code and the preview side by side.
 */
export function HtmlWorkbench({
  html,
  onChange,
  kind,
  title,
}: {
  html: string
  /** Leave out for read-only code */
  onChange?: (html: string) => void
  kind: "Web" | "Email"
  title: string
}) {
  const [view, setView] = useState<View>("preview")
  const [width, setWidth] = useState<EmailWidth>("desktop")
  const [full, setFull] = useState(false)
  const desktop = kind === "Web" ? "full" : "email"

  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
        <div className="inline-flex rounded-xl border p-0.5" role="group" aria-label="Show">
          {(
            [
              ["preview", Eye, "Preview"],
              ["code", Code2, onChange ? "Edit code" : "Code"],
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold",
                view === key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === "preview" && <EmailWidthToggle value={width} onChange={setWidth} />}
          <CopyHtmlButton html={html} size="sm" />
          <Button type="button" variant="outline" size="sm" onClick={() => setFull(true)}>
            <Maximize2 data-icon="inline-start" /> Full screen
          </Button>
        </div>
      </div>

      {view === "preview" ? (
        <div className={cn("max-h-[70vh] overflow-auto p-4 sm:p-6", emailBackdrop)}>
          <EmailFrame html={html} title={`${title} preview`} width={width} desktop={desktop} minHeight={360} />
        </div>
      ) : (
        <div className="p-3 sm:p-4">
          <CodeArea value={html} onChange={onChange} className="h-[60vh]" />
          {onChange && <p className="mt-2 text-xs text-muted-foreground">Edits show in the preview straight away. Save to keep them.</p>}
        </div>
      )}

      <Dialog open={full} onOpenChange={setFull}>
        <DialogContent showCloseButton={false} className="flex h-[100dvh] max-h-none w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <div className="min-w-0">
              <DialogTitle className="truncate font-heading text-lg font-extrabold">{title}</DialogTitle>
              <DialogDescription className="text-xs">{onChange ? "Edit on the left, the preview updates on the right." : "Full screen preview."}</DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <EmailWidthToggle value={width} onChange={setWidth} />
              <CopyHtmlButton html={html} size="sm" />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Close full screen" onClick={() => setFull(false)}>
                <X />
              </Button>
            </div>
          </div>
          <div className={cn("grid min-h-0 flex-1", onChange && "lg:grid-cols-2")}>
            {onChange && (
              <div className="min-h-0 border-b p-3 lg:border-r lg:border-b-0">
                <CodeArea value={html} onChange={onChange} className="h-full min-h-[40vh]" />
              </div>
            )}
            <div className={cn("min-h-0 overflow-auto p-4 sm:p-6", emailBackdrop)}>
              <EmailFrame html={html} title={`${title} full preview`} width={width} desktop={desktop} minHeight={480} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}

/** Just the preview, in a dialog: for a saved HTML opened from the list. */
export function HtmlPreviewDialog({
  open,
  onOpenChange,
  title,
  html,
  kind,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  html: string
  kind: "Web" | "Email"
}) {
  const [width, setWidth] = useState<EmailWidth>("desktop")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-full flex-col gap-0 p-0 sm:max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 pr-14">
          <div className="min-w-0">
            <DialogTitle className="truncate font-heading text-lg font-extrabold">{title}</DialogTitle>
            <DialogDescription className="text-xs">{kind === "Email" ? "Email" : "Website block"} preview</DialogDescription>
          </div>
          <div className="flex items-center gap-2">
            <EmailWidthToggle value={width} onChange={setWidth} />
            <CopyHtmlButton html={html} size="sm" />
          </div>
        </div>
        <div className={cn("min-h-0 flex-1 overflow-auto p-4 sm:p-6", emailBackdrop)}>
          <EmailFrame html={html} title={`${title} preview`} width={width} desktop={kind === "Web" ? "full" : "email"} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
