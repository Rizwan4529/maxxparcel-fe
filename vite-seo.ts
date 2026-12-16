import type { Plugin } from 'vite'

/**
 * robots.txt and sitemap.xml, built from the API: home, shop, categories, products, blog posts and the help
 * pages. Private pages (/admin, /account, /checkout, /cart and the emailed links) stay out.
 * Also fills __SITE_URL__ in index.html (canonical link and default preview image).
 * If the API can't be reached during a build, the sitemap still lists the fixed pages.
 */

type Entry = { path: string; lastmod?: string; priority?: number }

const STATIC_PAGES: Entry[] = [
  { path: '/', priority: 1 },
  { path: '/shop', priority: 0.9 },
  { path: '/auctions', priority: 0.8 },
  { path: '/blog', priority: 0.6 },
  { path: '/faq', priority: 0.5 },
  { path: '/contact', priority: 0.4 },
  { path: '/shipping', priority: 0.4 },
  { path: '/returns', priority: 0.4 },
  { path: '/terms', priority: 0.2 },
  { path: '/privacy', priority: 0.2 },
]

const PRIVATE = ['/admin', '/account', '/checkout', '/cart', '/order-success', '/newsletter/', '/email/', '/verify-link/']

/** Same address the app gives a post (src/lib/content.ts postPath). */
function postPath(id: number, title: string) {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 70)
    .replace(/-$/, '')
  return `/blog/${id}${slug ? `-${slug}` : ''}`
}

const day = (value?: string | null) => (value ? value.slice(0, 10) : undefined)

async function readAll<T>(apiUrl: string, path: string, query: Record<string, string> = {}): Promise<T[]> {
  const out: T[] = []
  for (let offset = 0; offset < 10000; offset += 100) {
    const url = new URL(`${apiUrl}/${path}`)
    for (const [k, v] of Object.entries({ ...query, limit: '100', offset: String(offset) })) url.searchParams.set(k, v)
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
    const json = (await res.json()) as { data?: T[]; count?: number }
    out.push(...(json.data ?? []))
    if (!json.data?.length || out.length >= (json.count ?? 0)) break
  }
  return out
}

async function dynamicPages(apiUrl: string, log: (msg: string) => void): Promise<Entry[]> {
  try {
    const [categories, products, posts, live, upcoming, past] = await Promise.all([
      readAll<{ slug: string }>(apiUrl, 'marketplace/v1/category/public/'),
      readAll<{ id: number; slug: string | null; updated_at?: string }>(apiUrl, 'marketplace/v1/product/public/', { status: 'Sale' }),
      readAll<{ id: number; title: string; published_at: string | null }>(apiUrl, 'marketplace/v1/news/update/public/'),
      readAll<{ id: number }>(apiUrl, 'marketplace/v1/auction/public/', { api_type: 'list', status: 'Live' }),
      readAll<{ id: number }>(apiUrl, 'marketplace/v1/auction/public/', { api_type: 'list', status: 'Scheduled' }),
      readAll<{ id: number; end_at?: string | null }>(apiUrl, 'marketplace/v1/auction/past/public/'),
    ])
    return [
      ...categories.map((c) => ({ path: `/category/${c.slug}`, priority: 0.8 })),
      ...products.map((p) => ({ path: `/product/${p.slug || p.id}`, lastmod: day(p.updated_at), priority: 0.7 })),
      ...posts.map((p) => ({ path: postPath(p.id, p.title), lastmod: day(p.published_at), priority: 0.5 })),
      ...[...live, ...upcoming].map((a) => ({ path: `/auction/${a.id}`, priority: 0.7 })),
      ...past.map((a) => ({ path: `/auction/${a.id}`, lastmod: day(a.end_at), priority: 0.3 })),
    ]
  } catch (error) {
    log(`sitemap: couldn't read the API at ${apiUrl} (${(error as Error).message}); listing the fixed pages only`)
    return []
  }
}

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function sitemapXml(siteUrl: string, entries: Entry[]) {
  const seen = new Set<string>()
  const urls = entries
    .filter((e) => !PRIVATE.some((p) => e.path.startsWith(p)) && !seen.has(e.path) && seen.add(e.path))
    .map((e) =>
      [
        '  <url>',
        `    <loc>${escapeXml(siteUrl + e.path)}</loc>`,
        e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
        e.priority !== undefined ? `    <priority>${e.priority.toFixed(1)}</priority>` : null,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

function robotsTxt(siteUrl: string) {
  return [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
}

export function seoFiles({ siteUrl, apiUrl }: { siteUrl: string; apiUrl: string }): Plugin {
  const site = siteUrl.replace(/\/$/, '')
  const api = apiUrl.replace(/\/$/, '')
  const sitemap = async (log: (msg: string) => void) => sitemapXml(site, [...STATIC_PAGES, ...(await dynamicPages(api, log))])

  return {
    name: 'maxxparcel-seo-files',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', site),
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/robots.txt' && path !== '/sitemap.xml') return next()
        const body = path === '/robots.txt' ? robotsTxt(site) : await sitemap((m) => server.config.logger.warn(m))
        res.setHeader('Content-Type', path === '/robots.txt' ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8')
        res.end(body)
      })
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(site) })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: await sitemap((m) => this.warn(m)) })
    },
  }
}
