import { adminApi, adminRequest } from "@/lib/admin/api"
import { SITE_URL } from "@/lib/seo"

/**
 * The embedder (backend misc/v1/hotlink/): product images hosted on our server, the HTML code made from them
 * (product cards for a website, or an email) and the HTML saved to edit or send again.
 */

export type EmbedderImage = {
  id: number
  name: string | null
  description: string | null
  tag: string | null
  price: string
  filename: string
  file_size: string
  width: number
  height: number
  dimensions: string
  /** <img> code pointing at the hosted image */
  html_code: string | null
  /** Where a click on the image goes; "" for nowhere */
  link: string
  /** The hosted image's URL */
  image: string
  created_at: string
  created_by: string | null
}

export type HtmlKind = "Web" | "Email"

export type SavedHtml = {
  id: number
  name: string
  kind: HtmlKind
  html: string
  subject: string
  /** Embedder image ids it was made from (for rebuilding with other colours) */
  images: number[]
  styles: Partial<CardStyles>
  /** Where each image's card goes, by image id; "" for nowhere */
  links: Record<string, string>
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export const IMAGES_KEY = ["admin", "embedder", "images"]
export const SAVED_KEY = ["admin", "embedder", "saved"]

export const listImages = (query: Record<string, string | number>, signal?: AbortSignal) =>
  adminRequest<EmbedderImage[]>("misc/v1/hotlink/", { query, signal })

export const getImage = (id: number, signal?: AbortSignal) => adminApi<EmbedderImage>("misc/v1/hotlink/", { query: { id }, signal })

export const saveImage = (body: FormData, id?: number) =>
  id ? adminRequest<EmbedderImage>("misc/v1/hotlink/", { method: "PATCH", query: { id }, body }) : adminRequest("misc/v1/hotlink/", { method: "POST", body })

export const deleteImages = (ids: number[]) =>
  adminRequest("misc/v1/hotlink/", { method: "DELETE", query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids) } })

export const listSaved = (query: Record<string, string | number>, signal?: AbortSignal) =>
  adminRequest<SavedHtml[]>("misc/v1/hotlink/html/", { query, signal })

export const getSaved = (id: number, signal?: AbortSignal) => adminApi<SavedHtml>("misc/v1/hotlink/html/", { query: { id }, signal })

export type SavedHtmlInput = Pick<SavedHtml, "name" | "kind" | "html"> & Partial<Pick<SavedHtml, "subject" | "images" | "styles" | "links">>

export const saveHtml = (body: Partial<SavedHtmlInput>, id?: number) =>
  id
    ? adminRequest<SavedHtml>("misc/v1/hotlink/html/", { method: "PATCH", query: { id }, body })
    : adminRequest<SavedHtml>("misc/v1/hotlink/html/", { method: "POST", body })

export const deleteSaved = (ids: number[]) =>
  adminRequest("misc/v1/hotlink/html/", { method: "DELETE", query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids) } })

export type EmailMode = "normal" | "template" | "both"

/** Sends from our email account. templated: the body is HTML; otherwise plain text. hotlinks: marked as sent. */
export const sendEmbedderEmail = (body: { emails: string[]; subject: string; body: string; templated: boolean; hotlinks?: number[] }) =>
  adminRequest("misc/v1/hotlink/email/", { method: "POST", body })

/* ---------- Files ---------- */

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
export const MAX_IMAGE_MB = 20

/** HEIC / HEIF (iPhone photos): Windows browsers often give them no type, so the extension decides too. */
export const isHeic = (file: File) => /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)

export function checkImageFile(file: File) {
  const okType = /^image\/(jpeg|png|webp|gif)$/i.test(file.type) || isHeic(file) || /\.(jpe?g|png|webp|gif)$/i.test(file.name)
  if (!okType) return "Use a JPG, PNG, WebP, GIF or HEIC image."
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `Images up to ${MAX_IMAGE_MB} MB are supported.`
  return null
}

/* ---------- Links and order ---------- */

/** What was typed as a full https link ("ebay.com/itm/1" gets its https://), or what's wrong with it. Empty means no link. */
export function readLink(text: string): { link: string; error?: string } {
  const typed = text.trim()
  if (!typed) return { link: "" }
  if (/^http:\/\//i.test(typed)) return { link: "", error: "Use a link that starts with https://, not http://" }
  const link = /^https:\/\//i.test(typed) ? typed.replace(/^https/i, "https") : `https://${typed}`
  if (/^https:\/\/([a-z0-9-]+\.)+[a-z][a-z0-9-]+(:\d+)?([/?#][^\s"<>]*)?$/i.test(link) && link.length <= 2000) return { link }
  return { link: "", error: "That isn't a full link. Copy it from the browser's address bar, like https://www.ebay.com/itm/123" }
}

/** eBay's own sites (ebay.com, ebay.co.uk…): the only ones a listing's description may link to. */
export const isEbayLink = (link: string) => /^https:\/\/([a-z0-9-]+\.)*ebay\.(com?\.[a-z]{2}|com|[a-z]{2})(:\d+)?([/?#]|$)/i.test(link)
export const EBAY_NOTE = "Not for an eBay listing: eBay only allows links to eBay pages there and may remove a listing that links elsewhere."

/** A link short enough for a row: no https:// or www. */
export const shortLink = (link: string) => link.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, "")

/** The images with the links saved with their HTML; one that wasn't saved keeps the image's own link. */
export const withLinks = (images: EmbedderImage[], links?: Record<string, string>) =>
  images.map((i) => ({ ...i, link: links?.[i.id] ?? i.link ?? "" }))

export const linksOf = (images: EmbedderImage[]) => Object.fromEntries(images.map((i) => [String(i.id), i.link]))

export function moveItem<T>(list: T[], from: number, to: number) {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/* ---------- HTML ---------- */

export const escapeHtml = (value: unknown = "") =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
export const formatEmbedPrice = (price: string | number | null | undefined) => {
  const n = Number(price)
  return Number.isFinite(n) ? usd.format(n) : ""
}

export type CardStyles = {
  containerBackground: string
  cardBackground: string
  cardBorder: string
  cardShadow: string
  imageBackground: string
  tagBackground: string
  tagText: string
  titleText: string
  descriptionText: string
  priceText: string
  bodyText: string
}

/** Maxxparcel's colours: lavender page, white cards, pink tags, deep purple prices. */
export const DEFAULT_CARD_STYLES: CardStyles = {
  containerBackground: "#F5F3FF",
  cardBackground: "#FFFFFF",
  cardBorder: "#E9E3FF",
  cardShadow: "#1C1045",
  imageBackground: "#F5F3FF",
  tagBackground: "#EC4899",
  tagText: "#FFFFFF",
  titleText: "#0B1020",
  descriptionText: "#4B5563",
  priceText: "#5B21B6",
  bodyText: "#1F2937",
}

export const CARD_STYLE_FIELDS: { key: keyof CardStyles; label: string }[] = [
  { key: "containerBackground", label: "Background" },
  { key: "cardBackground", label: "Card" },
  { key: "cardBorder", label: "Card border" },
  { key: "cardShadow", label: "Card shadow" },
  { key: "imageBackground", label: "Image backdrop" },
  { key: "tagBackground", label: "Tag" },
  { key: "tagText", label: "Tag text" },
  { key: "titleText", label: "Title" },
  { key: "descriptionText", label: "Description" },
  { key: "priceText", label: "Price" },
  { key: "bodyText", label: "Body text" },
]

/** A #RRGGBB colour (or the fallback): nothing else reaches the CSS. */
export const safeColor = (value: string | undefined, fallback = "#000000") => {
  if (/^#[0-9a-f]{6}$/i.test(value ?? "")) return (value as string).toUpperCase()
  if (/^#[0-9a-f]{3}$/i.test(value ?? "")) {
    const [, r, g, b] = value as string
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase()
  }
  return fallback
}

export const withDefaults = (styles: Partial<CardStyles> | undefined): CardStyles =>
  Object.fromEntries(
    (Object.keys(DEFAULT_CARD_STYLES) as (keyof CardStyles)[]).map((k) => [k, safeColor(styles?.[k], DEFAULT_CARD_STYLES[k])]),
  ) as CardStyles

type CardItem = Pick<EmbedderImage, "name" | "description" | "tag" | "price" | "image" | "link">

/** Wraps HTML in a link that opens in a new tab (eBay asks for that too), or leaves it as it is. */
const linked = (link: string, html: string, style = "") =>
  link ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener"${style && ` style="${style}"`}>${html}</a>` : html

/** Product cards for a website: a responsive grid, its own styles inside (class names prefixed so they don't clash). */
export function buildWebCards(items: CardItem[], styles: Partial<CardStyles>) {
  const s = withDefaults(styles)
  const cards = items
    .map((item) => {
      const name = escapeHtml(item.name || "Product")
      const tag = escapeHtml(item.tag || "")
      const description = escapeHtml(item.description || "")
      return `
  <div class="mxp-card">
    <div class="mxp-card-media">
      ${linked(item.link, `<img src="${escapeHtml(item.image)}" alt="${name}" class="mxp-card-image" loading="lazy">`)}
      ${tag ? `<span class="mxp-card-tag">${tag}</span>` : ""}
    </div>
    <div class="mxp-card-body">
      <h3 class="mxp-card-name">${linked(item.link, name)}</h3>
      ${description ? `<p class="mxp-card-description">${description}</p>` : ""}
      <div class="mxp-card-footer"><span class="mxp-card-price">${escapeHtml(formatEmbedPrice(item.price))}</span></div>
    </div>
  </div>`
    })
    .join("")

  return `<div class="mxp-cards">
  <style>
    .mxp-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 24px; padding: 24px; max-width: 1400px; margin: 0 auto; box-sizing: border-box; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: ${s.containerBackground}; color: ${s.bodyText}; }
    .mxp-cards * { box-sizing: border-box; }
    .mxp-card { display: flex; flex-direction: column; overflow: hidden; background: ${s.cardBackground}; border: 1px solid ${s.cardBorder}; border-radius: 18px; box-shadow: 0 10px 24px -14px ${s.cardShadow}40, 0 2px 6px -3px ${s.cardShadow}24; transition: transform .2s ease, box-shadow .2s ease; }
    .mxp-card:hover { transform: translateY(-4px); box-shadow: 0 18px 32px -14px ${s.cardShadow}55, 0 6px 12px -8px ${s.cardShadow}30; }
    .mxp-card-media { position: relative; width: 100%; padding-top: 75%; background: ${s.imageBackground}; overflow: hidden; }
    .mxp-card-image { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; padding: 16px; transition: transform .2s ease; }
    .mxp-card:hover .mxp-card-image { transform: scale(1.03); }
    .mxp-card-tag { position: absolute; top: 12px; right: 12px; padding: 5px 11px; border-radius: 999px; background: ${s.tagBackground}; color: ${s.tagText}; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .mxp-card-body { display: flex; flex-direction: column; flex-grow: 1; padding: 16px 18px 18px; }
    .mxp-card-name { margin: 0 0 6px; color: ${s.titleText}; font-size: 17px; font-weight: 700; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .mxp-card-name a { color: inherit; text-decoration: none; }
    .mxp-card-name a:hover { text-decoration: underline; }
    .mxp-card-description { flex-grow: 1; margin: 0 0 14px; color: ${s.descriptionText}; font-size: 14px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .mxp-card-footer { margin-top: auto; }
    .mxp-card-price { color: ${s.priceText}; font-size: 22px; font-weight: 800; }
    @media (max-width: 768px) { .mxp-cards { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; padding: 16px; } .mxp-card-name { font-size: 16px; } .mxp-card-price { font-size: 20px; } }
    @media (max-width: 480px) { .mxp-cards { grid-template-columns: 1fr; padding: 12px; } .mxp-card-media { padding-top: 90%; } }
  </style>${cards}
</div>`
}

/** An email of the chosen products: table layout and inline styles, two per row, so Gmail and Outlook show it. */
export function buildEmailHtml(items: CardItem[], message = "") {
  const text = message.trim()
  const intro = text
    ? `<tr><td style="padding:24px 24px 8px;"><p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1F2937;white-space:pre-wrap;">${escapeHtml(text)}</p></td></tr>`
    : ""
  const card = (item: CardItem) => `<td width="50%" valign="top" style="padding:8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border:1px solid #E9E3FF;border-radius:14px;">
                <tr><td style="padding:14px 14px 6px;text-align:center;">${linked(item.link, `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name || "Product")}" width="240" style="width:100%;max-width:240px;height:auto;border:0;border-radius:10px;display:block;margin:0 auto;">`)}</td></tr>
                ${item.tag ? `<tr><td style="padding:4px 14px 0;"><span style="display:inline-block;background-color:#EC4899;color:#FFFFFF;padding:4px 10px;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:.04em;">${escapeHtml(item.tag)}</span></td></tr>` : ""}
                <tr><td style="padding:10px 14px 16px;">
                  <h3 style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.35;color:#0B1020;">${linked(item.link, escapeHtml(item.name || "Product"), "color:#0B1020;text-decoration:none;")}</h3>
                  ${item.description ? `<p style="margin:0 0 10px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#4B5563;">${escapeHtml(item.description)}</p>` : ""}
                  <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:bold;color:#5B21B6;">${escapeHtml(formatEmbedPrice(item.price))}</p>
                </td></tr>
              </table>
            </td>`
  const rows: string[] = []
  for (let i = 0; i < items.length; i += 2) {
    const pair = items.slice(i, i + 2)
    rows.push(`<tr>
            ${pair.map(card).join("\n            ")}${pair.length === 1 ? '\n            <td width="50%" style="padding:8px;"></td>' : ""}
          </tr>`)
  }
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Maxxparcel</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F3FF;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F3FF;">
    <tr>
      <td align="center" style="padding:16px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;">
          ${intro}
          <tr>
            <td style="padding:8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${rows.join("\n          ")}
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:24px;">
              <a href="${escapeHtml(`${SITE_URL}/shop`)}" target="_blank" style="display:inline-block;background-color:#7C3AED;color:#FFFFFF;text-decoration:none;padding:14px 30px;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;">Browse the shop</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export const copyText = async (text: string) => {
  await navigator.clipboard.writeText(text)
}
