import { useState, type ReactNode } from "react"
import { EditorContent, Node, mergeAttributes, useEditor, useEditorState, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Image from "@tiptap/extension-image"
import Placeholder from "@tiptap/extension-placeholder"
import {
  Bold,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  MousePointerClick,
  PackagePlus,
  Redo2,
  SquareDashed,
  Undo2,
  Unlink,
  UserRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TextField } from "@/components/checkout/Fields"
import { ProductPickerDialog } from "@/components/admin/campaigns/ProductPickerDialog"
import { cardData, type ProductCard } from "@/lib/admin/campaigns"
import { cn } from "@/lib/utils"

/** A button: saved as <a data-email-button href>Label</a>; the email turns it into a purple pill button. */
const EmailButton = Node.create({
  name: "emailButton",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { href: { default: "" }, label: { default: "Button", renderHTML: () => ({}) } }
  },
  parseHTML() {
    return [
      {
        tag: "a[data-email-button]",
        // Before the link mark's a[href], or a button would load as a plain link
        priority: 1000,
        getAttrs: (el) => ({ href: el.getAttribute("href") || "", label: el.textContent || "Button" }),
      },
    ]
  },
  renderHTML({ node, HTMLAttributes }) {
    return ["a", mergeAttributes(HTMLAttributes, { "data-email-button": "true", href: node.attrs.href, class: "email-button" }), node.attrs.label]
  },
})

/** An image that opens a link when clicked (data-href; without one the email links it to the shop). */
const LinkedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      href: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-href"),
        renderHTML: (attrs) => (attrs.href ? { "data-href": attrs.href } : {}),
      },
    }
  },
})

const productPreview = (p: ProductCard) => [
  "div",
  { class: "email-product" },
  ...(p.image ? [["img", { src: p.image, alt: "" }]] : []),
  ["span", { class: "email-product-price" }, p.price || ""],
  ["strong", { class: "email-product-title" }, p.title || ""],
  ...(p.details ? [["span", { class: "email-product-details" }, p.details]] : []),
]

/**
 * Products from the shop as one block: <div data-product-grid="grid|spotlight" data-products="[…]">. The email shows
 * them as cards two a row or one big product each; here a close preview.
 */
const ProductGrid = Node.create({
  name: "productGrid",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      layout: {
        default: "grid",
        parseHTML: (el) => (el.getAttribute("data-product-grid") === "spotlight" ? "spotlight" : "grid"),
        renderHTML: () => ({}),
      },
      products: {
        default: [],
        parseHTML: (el) => {
          try {
            const value = JSON.parse(el.getAttribute("data-products") || "[]")
            return Array.isArray(value) ? value : []
          } catch {
            return []
          }
        },
        renderHTML: () => ({}),
      },
    }
  },
  parseHTML() {
    return [{ tag: "div[data-product-grid]", priority: 1000 }]
  },
  renderHTML({ node }) {
    const { layout, products } = node.attrs as { layout: string; products: ProductCard[] }
    // TipTap's DOMOutputSpec typing doesn't follow nested arrays built at runtime
    return [
      "div",
      { "data-product-grid": layout, "data-products": JSON.stringify(products), class: `email-products email-products-${layout}` },
      ...products.map(productPreview),
    ] as unknown as [string, Record<string, string>]
  },
})

const withHttps = (url: string) => {
  const v = url.trim()
  if (!v || /^(https?:|mailto:|tel:|\/)/i.test(v)) return v
  return `https://${v}`
}

type DialogKind = "link" | "image" | "button" | "products" | null

/**
 * The campaign body: headings, text, lists, a highlighted box, dividers, images (each can open a link), buttons,
 * product cards from the shop and the reader's first name. Value and onChange are HTML.
 */
export function CampaignContentEditor({ value, onChange, invalid }: { value: string; onChange: (html: string) => void; invalid?: boolean }) {
  const [dialog, setDialog] = useState<DialogKind>(null)
  const editor = useEditor({
    immediatelyRender: true,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      LinkedImage.configure({ inline: false }),
      EmailButton,
      ProductGrid,
      Placeholder.configure({ placeholder: "Write the email. Add products, buttons and pictures from the toolbar." }),
    ],
    content: value,
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML()
      onChange(html === "<p></p>" ? "" : html)
    },
    editorProps: {
      attributes: {
        "aria-label": "Email content",
        "aria-multiline": "true",
        role: "textbox",
        class: "rich-text email-editor max-w-none px-5 py-4 text-[0.95rem] outline-none min-h-[360px]",
      },
    },
  })

  if (!editor) return null
  // A block followed by an empty line, so the cursor lands below it
  const insertBlock = (node: Record<string, unknown>) =>
    editor
      .chain()
      .focus()
      .insertContent([node, { type: "paragraph" }])
      .run()

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-input bg-card transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15",
        invalid && "border-destructive",
        "[&_.is-editor-empty:first-child::before]:pointer-events-none [&_.is-editor-empty:first-child::before]:float-left [&_.is-editor-empty:first-child::before]:h-0 [&_.is-editor-empty:first-child::before]:text-muted-foreground/70 [&_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",
      )}
    >
      <Toolbar editor={editor} onDialog={setDialog} />
      <EditorContent editor={editor} />

      <FormDialog
        open={dialog === "link"}
        onClose={() => setDialog(null)}
        title="Link"
        description="Select some text first, then add where it goes."
        submit="Save link"
        fields={[{ name: "href", label: "Web address", placeholder: "https://maxxparcel.com/shop", required: true, initial: (editor.getAttributes("link").href as string) ?? "" }]}
        onSubmit={({ href }) => editor.chain().focus().extendMarkRange("link").setLink({ href: withHttps(href) }).run()}
      />
      <FormDialog
        open={dialog === "image"}
        onClose={() => setDialog(null)}
        title="Insert a picture"
        description="Use a picture that's already online (https). Clicking it opens the link, or the shop when there's none."
        submit="Insert picture"
        fields={[
          { name: "src", label: "Picture address", placeholder: "https://…/banner.jpg", required: true },
          { name: "alt", label: "Describe it (for people who can't see pictures)", placeholder: "New graphics cards on a desk" },
          { name: "href", label: "Opens when clicked", placeholder: "https://maxxparcel.com/shop", optional: true },
        ]}
        onSubmit={({ src, alt, href }) =>
          editor
            .chain()
            .focus()
            .setImage({ src: withHttps(src), alt } as { src: string; alt: string })
            .updateAttributes("image", { href: withHttps(href) || null })
            .run()
        }
      />
      <FormDialog
        open={dialog === "button"}
        onClose={() => setDialog(null)}
        title="Insert a button"
        submit="Insert button"
        fields={[
          { name: "label", label: "Button text", placeholder: "Shop the deals", required: true },
          { name: "href", label: "Where it goes", placeholder: "https://maxxparcel.com/shop", required: true },
        ]}
        onSubmit={({ label, href }) => insertBlock({ type: "emailButton", attrs: { label: label.trim(), href: withHttps(href) } })}
      />
      <ProductPickerDialog
        open={dialog === "products"}
        onOpenChange={(o) => !o && setDialog(null)}
        onInsert={(layout, cards) => insertBlock({ type: "productGrid", attrs: { layout, products: cards.map(cardData) } })}
      />
    </div>
  )
}

function Toolbar({ editor, onDialog }: { editor: Editor; onDialog: (d: DialogKind) => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      box: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })
  const chain = () => editor.chain().focus()
  return (
    <div role="toolbar" aria-label="Email blocks" className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1">
      <Tool label="Bold" active={s.bold} onClick={() => chain().toggleBold().run()}>
        <Bold />
      </Tool>
      <Tool label="Italic" active={s.italic} onClick={() => chain().toggleItalic().run()}>
        <Italic />
      </Tool>
      <Tool label="Heading" active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
        <Heading2 />
      </Tool>
      <Tool label="Subheading" active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
        <Heading3 />
      </Tool>
      <Tool label="Bulleted list" active={s.bullet} onClick={() => chain().toggleBulletList().run()}>
        <List />
      </Tool>
      <Tool label="Numbered list" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrdered />
      </Tool>
      <Tool label="Link" active={s.link} onClick={() => onDialog("link")}>
        <Link2 />
      </Tool>
      {s.link && (
        <Tool label="Remove link" onClick={() => chain().extendMarkRange("link").unsetLink().run()}>
          <Unlink />
        </Tool>
      )}
      <Divider />
      <Tool label="Highlighted box" active={s.box} onClick={() => chain().toggleBlockquote().run()} text="Box">
        <SquareDashed />
      </Tool>
      <Tool label="Divider" onClick={() => chain().setHorizontalRule().run()}>
        <Minus />
      </Tool>
      <Tool label="Picture" onClick={() => onDialog("image")}>
        <ImageIcon />
      </Tool>
      <Tool label="Button" onClick={() => onDialog("button")} text="Button">
        <MousePointerClick />
      </Tool>
      <Tool label="Products" onClick={() => onDialog("products")} text="Products" accent>
        <PackagePlus />
      </Tool>
      <Tool label="Reader's first name" onClick={() => chain().insertContent("{{first_name}}").run()} text="First name">
        <UserRound />
      </Tool>
      <div className="ml-auto flex">
        <Tool label="Undo" disabled={!s.canUndo} onClick={() => chain().undo().run()}>
          <Undo2 />
        </Tool>
        <Tool label="Redo" disabled={!s.canRedo} onClick={() => chain().redo().run()}>
          <Redo2 />
        </Tool>
      </div>
    </div>
  )
}

function Tool({
  label,
  text,
  active,
  accent,
  disabled,
  onClick,
  children,
}: {
  label: string
  text?: string
  active?: boolean
  accent?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={text ? undefined : label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the cursor in the editor
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-40 [&_svg]:size-4",
        text && "px-2 text-xs font-semibold",
        active && "bg-primary/12 text-primary hover:bg-primary/15 hover:text-primary",
        accent && "text-primary",
      )}
    >
      {children}
      {text && <span>{text}</span>}
    </button>
  )
}

const Divider = () => <span className="mx-1 h-5 w-px bg-border" aria-hidden />

type Field = { name: string; label: string; placeholder?: string; required?: boolean; optional?: boolean; initial?: string }

/** A small form in a dialog (link, picture, button). */
function FormDialog({
  open,
  onClose,
  title,
  description,
  submit,
  fields,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  submit: string
  fields: Field[]
  onSubmit: (values: Record<string, string>) => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {open && <FormBody title={title} description={description} submit={submit} fields={fields} onSubmit={onSubmit} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function FormBody({ title, description, submit, fields, onSubmit, onClose }: Omit<Parameters<typeof FormDialog>[0], "open">) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, f.initial ?? ""])))
  const valid = fields.every((f) => !f.required || values[f.name]?.trim())
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        onSubmit(values)
        onClose()
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      {fields.map((f, i) => (
        <TextField
          key={f.name}
          autoFocus={i === 0}
          label={f.label}
          optional={f.optional}
          value={values[f.name] ?? ""}
          placeholder={f.placeholder}
          onChange={(e) => setValues((now) => ({ ...now, [f.name]: e.target.value }))}
        />
      ))}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!valid}>
          {submit}
        </Button>
      </DialogFooter>
    </form>
  )
}
