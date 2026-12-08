/** Build an Unsplash CDN URL for a photo id. */
export const unsplash = (id: string, width = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`

/**
 * Return the same Unsplash image at a different width (for thumbnails and
 * srcset). Non-Unsplash URLs (e.g. admin uploads) are returned unchanged.
 */
export function imageAt(url: string, width: number) {
  if (!url.includes("images.unsplash.com")) return url
  return url.replace(/([?&])w=\d+/, `$1w=${width}`)
}
