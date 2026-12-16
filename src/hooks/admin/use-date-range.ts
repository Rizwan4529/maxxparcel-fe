import { useSearchParams } from "react-router-dom"
import { RANGE_PRESETS, presetRange, type DateRange, type RangePreset } from "@/lib/admin/analytics"

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** The page's date range in the URL (?range=7d, or ?range=custom&from=2026-11-01&to=2026-11-30) so it can be shared. */
export function useDateRange(fallback: Exclude<RangePreset, "custom"> = "30d") {
  const [params, setParams] = useSearchParams()
  const raw = params.get("range")
  const from = params.get("from") ?? ""
  const to = params.get("to") ?? ""
  const customOk = raw === "custom" && ISO.test(from) && ISO.test(to) && from <= to
  const preset: RangePreset = customOk ? "custom" : RANGE_PRESETS.some((p) => p.key === raw) ? (raw as RangePreset) : fallback
  const range: DateRange = preset === "custom" ? { from, to } : presetRange(preset)

  const setPreset = (next: Exclude<RangePreset, "custom">) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.delete("from")
        p.delete("to")
        if (next === fallback) p.delete("range")
        else p.set("range", next)
        return p
      },
      { replace: true },
    )

  const setCustom = (next: DateRange) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.set("range", "custom")
        p.set("from", next.from)
        p.set("to", next.to)
        return p
      },
      { replace: true },
    )

  return { preset, range, setPreset, setCustom }
}
