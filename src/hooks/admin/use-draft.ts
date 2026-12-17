import { useState } from "react"

const numeric = (value: unknown) => typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))

/** Equal values, with "0.0700" and "0.07" (decimals from the API vs typed) counted as the same */
const same = (a: unknown, b: unknown) =>
  numeric(a) && numeric(b) ? Number(a) === Number(b) : JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * Local edits of some saved fields: `draft` starts from `saved` (pick the keys), `changes` is only what differs,
 * so a save sends just the edited fields.
 */
export function useDraft<T extends Record<string, unknown>, K extends keyof T>(saved: T, keys: readonly K[]) {
  const [draft, setDraft] = useState(() => Object.fromEntries(keys.map((key) => [key, saved[key]])) as Pick<T, K>)
  const set = <F extends K>(key: F, value: T[F]) => setDraft((current) => ({ ...current, [key]: value }))
  const changes = Object.fromEntries(keys.filter((key) => !same(draft[key], saved[key])).map((key) => [key, draft[key]])) as Partial<Pick<T, K>>
  /** Start over from a record (e.g. the one a save returned, so trimmed values don't look edited) */
  const load = (record: T) => setDraft(Object.fromEntries(keys.map((key) => [key, record[key]])) as Pick<T, K>)
  const reset = () => load(saved)
  return { draft, set, changes, dirty: Object.keys(changes).length > 0, reset, load }
}
