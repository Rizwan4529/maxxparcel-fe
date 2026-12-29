import { useState } from "react"
import { Reorder, useDragControls } from "framer-motion"
import { ArrowDown, ArrowUp, ExternalLink, GripVertical, Link2, Trash2, X } from "lucide-react"
import { InlineSelectBar, PickMark } from "@/components/admin/SelectBar"
import { TextField } from "@/components/checkout/Fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { usePicking } from "@/hooks/admin/use-hold-to-select"
import { EBAY_NOTE, isEbayLink, moveItem, readLink, shortLink, type EmbedderImage } from "@/lib/admin/embedder"
import { SITE_URL } from "@/lib/seo"
import { cn } from "@/lib/utils"

/** The products going into the code: drag (or the arrows) to put them in order, link each picture, leave some out. */
export function ProductList({ images, onChange, disabled, inDialog }: { images: EmbedderImage[]; onChange: (images: EmbedderImage[]) => void; disabled?: boolean; inDialog?: boolean }) {
  const [linking, setLinking] = useState<EmbedderImage | null>(null)
  // One picture always stays, so there is something to make code from
  const several = images.length > 1 && !disabled
  const pick = usePicking(several ? images.map((i) => String(i.id)) : [])
  return (
    <>
      <Reorder.Group
        {...(several ? pick.list : {})}
        axis="y"
        values={images.map((i) => i.id)}
        onReorder={(ids: number[]) => onChange(ids.flatMap((id) => images.find((i) => i.id === id) ?? []))}
        className="space-y-2"
      >
        {images.map((image, index) => (
          <ProductRow
            key={image.id}
            image={image}
            picking={pick.picking}
            picked={pick.has(String(image.id))}
            index={index}
            count={images.length}
            disabled={disabled}
            onMove={(by) => onChange(moveItem(images, index, index + by))}
            onLink={() => setLinking(image)}
            onRemove={() => onChange(images.filter((i) => i.id !== image.id))}
          />
        ))}
      </Reorder.Group>
      {pick.picking && (
        <InlineSelectBar className={cn("mt-2", !inDialog && "max-lg:bottom-[calc(4.5rem+env(safe-area-inset-bottom))]")} count={pick.count} all={pick.all} onAll={pick.pickAll} onClear={pick.clear}>
          {pick.all ? (
            <p className="text-sm text-muted-foreground">Keep at least one picture.</p>
          ) : (
            <Button type="button" size="sm" variant="outline" className="text-error hover:text-error" onClick={() => onChange(images.filter((i) => !pick.has(String(i.id))))}>
              <Trash2 data-icon="inline-start" /> Leave out
            </Button>
          )}
        </InlineSelectBar>
      )}
      <Dialog open={linking !== null} onOpenChange={(o) => !o && setLinking(null)}>
        <DialogContent className="sm:max-w-md">
          {linking && (
            <LinkForm
              image={linking}
              count={images.length}
              onCancel={() => setLinking(null)}
              onSave={(link, all) => {
                const next = images.map((i) => ((all || i.id === linking.id) && i.link !== link ? { ...i, link } : i))
                // Saving it unchanged must not rebuild the code over hand edits
                if (next.some((i, n) => i !== images[n])) onChange(next)
                setLinking(null)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

type RowProps = {
  picking: boolean
  picked: boolean
  image: EmbedderImage
  index: number
  count: number
  disabled?: boolean
  onMove: (by: -1 | 1) => void
  onLink: () => void
  onRemove: () => void
}

function ProductRow({ picking, picked, image, index, count, disabled, onMove, onLink, onRemove }: RowProps) {
  const controls = useDragControls()
  const name = image.name || image.filename
  const several = count > 1 && !disabled
  return (
    <Reorder.Item
      value={image.id}
      data-pick={several ? image.id : undefined}
      dragListener={false}
      dragControls={controls}
      className={cn("list-none rounded-xl border bg-card p-2", picking && "flex cursor-pointer items-center gap-3 pl-3", picked && "border-primary bg-primary/6 ring-1 ring-primary")}
      whileDrag={{ scale: 1.01, boxShadow: "var(--shadow-lift)", zIndex: 10 }}
    >
      {picking && (
        <button type="button" role="checkbox" aria-checked={picked} aria-label={`Select ${name}`}>
          <PickMark on={picked} />
        </button>
      )}
      <div inert={picking} className={picking ? "min-w-0 flex-1" : undefined}>
        <div className="flex items-center gap-2">
          {several && (
            <button
              type="button"
              onPointerDown={(e) => controls.start(e)}
              data-no-hold=""
              className="-mr-1 grid h-10 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-accent active:cursor-grabbing"
              aria-label={`Drag to reorder ${name}`}
            >
              <GripVertical className="size-5" aria-hidden />
            </button>
          )}
          <img src={image.image} alt="" draggable={false} className="size-10 shrink-0 rounded-lg bg-lavender object-contain" />
          <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug">
            {count > 1 && <span className="font-semibold tabular-nums">{index + 1}. </span>}
            {name}
          </span>
          {several && (
            <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Leave out ${name}`} className="text-muted-foreground">
              <X />
            </Button>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1">
          {disabled ? (
            <span className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground">{image.link ? shortLink(image.link) : "No link"}</span>
          ) : (
            <button
              type="button"
              onClick={onLink}
              aria-label={image.link ? `Change the link of ${name}` : `Add a link to ${name}`}
              title={image.link || undefined}
              className="inline-flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-lg px-2 text-left text-xs font-semibold text-primary hover:bg-accent"
            >
              <Link2 className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{image.link ? shortLink(image.link) : "Add link"}</span>
            </button>
          )}
          {several && (
            <>
              <Button type="button" variant="ghost" size="icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>
                <ArrowUp />
              </Button>
              <Button type="button" variant="ghost" size="icon" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>
                <ArrowDown />
              </Button>
            </>
          )}
        </div>
      </div>
    </Reorder.Item>
  )
}

function LinkForm({ image, count, onSave, onCancel }: { image: EmbedderImage; count: number; onSave: (link: string, all: boolean) => void; onCancel: () => void }) {
  const [text, setText] = useState(image.link)
  const [all, setAll] = useState(false)
  const [tried, setTried] = useState(false)
  const { link, error } = readLink(text)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        // Inside the email dialog's page the event would bubble on
        e.stopPropagation()
        setTried(true)
        if (!error) onSave(link, all)
      }}
      noValidate
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle className="font-heading text-lg font-extrabold">Link for this picture</DialogTitle>
        <DialogDescription>Clicking “{image.name || image.filename}” opens this page in a new tab.</DialogDescription>
      </DialogHeader>
      <TextField
        label="Paste the link"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        autoFocus
        value={text}
        onChange={(e) => (setText(e.target.value), setTried(false))}
        onBlur={() => setTried(true)}
        error={tried ? error : undefined}
        placeholder="https://www.ebay.com/itm/123"
        hint={link && !isEbayLink(link) ? EBAY_NOTE : "An eBay listing, your store, any https page. Leave it empty for no link."}
      />
      <div className="flex flex-wrap gap-2 max-sm:action-row">
        <Button type="button" variant="outline" size="sm" onMouseDown={(e) => e.preventDefault()} onClick={() => setText(SITE_URL)}>
          Use the Maxxparcel store
        </Button>
        {link && (
          <Button asChild variant="outline" size="sm">
            <a href={link} target="_blank" rel="noopener noreferrer">
              <ExternalLink data-icon="inline-start" /> Test link
            </a>
          </Button>
        )}
      </div>
      {count > 1 && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox checked={all} onCheckedChange={(c) => setAll(c === true)} /> Use this link for all {count} products
        </label>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="lg">
          {link || !image.link ? "Save link" : "Remove link"}
        </Button>
      </DialogFooter>
    </form>
  )
}
