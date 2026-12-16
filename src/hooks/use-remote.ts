import { useCallback, useEffect, useEffectEvent, useState } from "react"
import { errorMessage } from "@/lib/api"

type Result<T> = { key: string; data: T | null; error: string | null }

/**
 * Loads data for `key` (refetches when it changes) and keeps the last result on screen while the next one loads.
 * reload() fetches again in the background (polling, a countdown reaching zero) without blanking the page.
 */
export function useRemote<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const run = useEffectEvent((signal: AbortSignal, k: string) =>
    load(signal)
      .then((data) => setResult({ key: k, data, error: null }))
      .catch((error) => {
        const message = errorMessage(error)
        if (message && !signal.aborted) setResult((prev) => ({ key: k, data: prev?.key === k ? prev.data : null, error: message }))
      }),
  )

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    run(controller.signal, key)
    return () => controller.abort()
  }, [key, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const current = result?.key === key ? result : null
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    /** First load for this key (nothing to show yet) */
    loading: key !== null && !current,
    /** The previous key's data, for keeping a grid on screen while a filter change loads */
    stale: result?.data ?? null,
    reload,
  }
}
