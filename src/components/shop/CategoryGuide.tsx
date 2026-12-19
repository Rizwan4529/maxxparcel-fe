import { Link } from "react-router-dom"
import { BookOpen } from "lucide-react"
import type { Category } from "@/data/types"

type Block = { kind: "h2" | "p"; text: string }

/** The admin's plain-text guide: blank lines split paragraphs, a line starting "## " is a heading. */
function parseGuide(text: string): Block[] {
  const blocks: Block[] = []
  for (const raw of text.trim().split(/\n\s*\n/)) {
    const part = raw.trim()
    if (!part) continue
    if (part.startsWith("## ")) {
      const [heading, ...rest] = part.slice(3).split("\n")
      blocks.push({ kind: "h2", text: heading.trim() })
      const body = rest.join(" ").replace(/\s+/g, " ").trim()
      if (body) blocks.push({ kind: "p", text: body })
    } else {
      blocks.push({ kind: "p", text: part.replace(/\s+/g, " ") })
    }
  }
  return blocks
}

/** "How to choose" copy under a category's products: answers buyers' questions and helps the page rank. */
export function CategoryGuide({ category }: { category: Category }) {
  const blocks = category.guide ? parseGuide(category.guide) : []
  if (blocks.length === 0) return null
  const isService = category.type === "service"

  return (
    <section aria-labelledby="category-guide" className="mt-16 border-t pt-12 md:mt-20 md:pt-16">
      <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <BookOpen className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-xs font-bold tracking-[0.12em] text-primary uppercase">Buying guide</p>
          <h2 id="category-guide" className="mt-1.5 text-2xl leading-tight text-balance">
            {isService ? `Planning your ${category.name.toLowerCase()} project` : `Choosing the right ${category.name}`}
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Written by the Maxxparcel team. Still unsure?{" "}
            <Link to="/contact" className="font-semibold text-primary underline-offset-4 hover:underline">
              Ask us
            </Link>
            .
          </p>
        </div>
        <div className="rich-text max-w-3xl">
          {blocks.map((block, index) =>
            block.kind === "h2" ? <h3 key={index}>{block.text}</h3> : <p key={index}>{block.text}</p>,
          )}
        </div>
      </div>
    </section>
  )
}
