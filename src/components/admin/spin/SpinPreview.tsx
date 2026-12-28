import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { SelectField } from "@/components/checkout/Fields"
import { SpinGifMaker } from "@/components/admin/spin/SpinGifMaker"
import { SpinCanvas } from "@/components/spin/SpinCanvas"
import { SPIN_BACKDROP } from "@/components/spin/SpinCardMedia"
import { CATEGORIES_KEY, PRODUCTS_KEY, coinCategoryIds, getProduct, listCategories, listProducts } from "@/lib/admin/catalogue"
import { P } from "@/lib/admin/permissions"
import { resolveSpin, type SpinMode, type SpinSources } from "@/lib/coin-spin"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

/** The store's coin look, tried on one of the shop's coins (or a sample coin) before it's saved. */
export function SpinPreview({ mode, look }: { mode: SpinMode; look: Record<string, unknown> }) {
  const canRead = useCan(P.readProduct)
  const [picked, setPicked] = useState<string | null>(null)
  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal), enabled: canRead })
  const ids = coinCategoryIds(categories.data ?? [])
  const query = { category: ids.join(","), limit: 20, offset: 0, order: "desc", order_by: "updated_at" }
  const coins = useQuery({ queryKey: [...PRODUCTS_KEY, "spin-preview", query], queryFn: ({ signal }) => listProducts(query, signal), enabled: ids.length > 0 })
  const list = (coins.data?.data ?? []).filter((c) => c.thumbnail)
  const coinId = picked ?? (list[0] ? String(list[0].id) : "")
  const coin = useQuery({ queryKey: [...PRODUCTS_KEY, "one", Number(coinId)], queryFn: ({ signal }) => getProduct(Number(coinId), signal), enabled: coinId !== "" })
  const product = coinId ? coin.data : undefined

  const photos = useMemo<SpinSources>(() => {
    const face = (type: string) => product?.photos.find((p) => p.type === type)?.image
    return { front: face("Front") ?? product?.photos[0]?.image, back: face("Back"), side: face("Side") }
  }, [product])
  // The coin's photo fit, with the store's look instead of its own
  const settings = useMemo(() => resolveSpin(mode, look, { ...product?.spin_settings, custom_look: false }).settings, [mode, look, product])
  const title = product?.title ?? "Sample coin"

  return (
    <div className="space-y-4">
      <SelectField label="Preview with" value={coinId} onChange={(e) => setPicked(e.target.value)} options={[...list.map((c) => ({ code: String(c.id), name: c.title })), { code: "", name: "Sample coin" }]} />
      <div className={cn("mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-2xl", SPIN_BACKDROP)}>
        {(coinId === "" || product) && <SpinCanvas photos={photos} settings={settings} title={title} />}
      </div>
      <SpinGifMaker photos={photos} settings={settings} title={title} />
    </div>
  )
}
