import { useAuthStore } from "@/stores/auth"
import { useAdminAuthStore } from "@/stores/admin-auth"
import { logger } from "@/lib/logger"

/**
 * Small client for the Maxxparcel Django API.
 * Every answer is `{ message, data, count }`; errors carry a ready-to-show `message`.
 * Signed-in calls send the access token and refresh it once on a 401.
 * The shop and the admin keep separate sessions: `session: "admin"` sends the staff token instead of the customer's.
 */

export const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000/api").replace(/\/$/, "")

export type ApiEnvelope<T> = { message: string; data: T; count?: number }

export class ApiError extends Error {
  status: number
  data: unknown
  /** The server's X-Request-ID, so a failure can be found in the logs */
  requestId: string | null
  constructor(message: string, status: number, data?: unknown, requestId: string | null = null) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.data = data
    this.requestId = requestId
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  query?: Query
  body?: unknown
  /** Send the signed-in user's token (default true when someone is signed in) */
  auth?: boolean
  /** Which sign-in's token to send: the customer's (default) or the staff member's */
  session?: Session
  signal?: AbortSignal
}

export type Session = "shop" | "admin"

type TokenStore = { refreshToken: string | null; setTokens: (access: string, refresh: string) => void; clear: () => void }

const sessions: Record<Session, { access: () => string | null; state: () => TokenStore }> = {
  shop: { access: () => useAuthStore.getState().accessToken, state: () => useAuthStore.getState() },
  admin: { access: () => useAdminAuthStore.getState().accessToken, state: () => useAdminAuthStore.getState() },
}

const NETWORK_ERROR = "We couldn't reach Maxxparcel. Check your connection and try again."
const FALLBACK_ERROR = "Something went wrong. Please try again."

function buildUrl(path: string, query?: Query) {
  const url = new URL(`${API_URL}/${path.replace(/^\//, "")}`)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value))
  }
  return url.toString()
}

async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<{ res: Response; json: ApiEnvelope<T> | null }> {
  const headers: Record<string, string> = { Accept: "application/json" }
  const isForm = options.body instanceof FormData
  if (options.body !== undefined && !isForm) headers["Content-Type"] = "application/json"
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error
    logger.warn(`API unreachable: ${options.method ?? "GET"} ${path.split("?")[0]}`, { context: { path: path.split("?")[0], online: navigator.onLine } })
    throw new ApiError(NETWORK_ERROR, 0)
  }
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null
  return { res, json }
}

/** One refresh at a time per session, shared by every request that got a 401 meanwhile. */
const refreshing: Record<Session, Promise<string | null> | null> = { shop: null, admin: null }

function refreshAccessToken(session: Session) {
  refreshing[session] ??= (async () => {
    const { refreshToken, setTokens, clear } = sessions[session].state()
    if (!refreshToken) return null
    const { res, json } = await send<{ access_token: string; refresh_token: string }>(
      "user/v1/refresh/",
      { method: "POST", body: { refresh_token: refreshToken } },
      null,
    ).catch(() => ({ res: null, json: null }))
    if (!res?.ok || !json?.data?.access_token) {
      // The session ended (logged out elsewhere, expired): sign out here too
      if (res && res.status === 401) clear()
      return null
    }
    setTokens(json.data.access_token, json.data.refresh_token ?? refreshToken)
    return json.data.access_token
  })().finally(() => {
    refreshing[session] = null
  })
  return refreshing[session]
}

/** Call the API and return the whole envelope. Throws ApiError with the server's message on failure. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const useAuth = options.auth ?? true
  const session = options.session ?? "shop"
  const token = useAuth ? sessions[session].access() : null
  let { res, json } = await send<T>(path, options, token)

  if (res.status === 401 && token) {
    const fresh = await refreshAccessToken(session)
    if (fresh) ({ res, json } = await send<T>(path, options, fresh))
  }

  if (!res.ok) {
    const requestId = res.headers.get("X-Request-ID")
    // Server failures go to Client errors with the request id; 4xx answers are the user's to fix
    if (res.status >= 500) {
      logger.error(`API ${res.status}: ${options.method ?? "GET"} ${path.split("?")[0]}`, { requestId, context: { status: res.status, path: path.split("?")[0] } })
    }
    throw new ApiError(json?.message || FALLBACK_ERROR, res.status, json?.data, requestId)
  }
  return json ?? { message: "", data: undefined as T }
}

/** Call the API and return only `data`. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await apiRequest<T>(path, options)).data
}

/** Read every page of a list endpoint (limit / offset); the store's catalogue is small enough to keep in memory. */
export async function apiAll<T>(path: string, query: Query = {}, pageSize = 100): Promise<T[]> {
  const out: T[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, count } = await apiRequest<T[]>(path, { query: { ...query, limit: pageSize, offset }, auth: false })
    out.push(...(data ?? []))
    if (!data?.length || out.length >= (count ?? 0)) break
  }
  return out
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : error instanceof Error && error.name !== "AbortError" ? FALLBACK_ERROR : ""
