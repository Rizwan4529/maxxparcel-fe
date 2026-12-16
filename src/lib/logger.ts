/**
 * Website error reporting (backend: POST misc/v1/client-logs/, shown in the admin under Client errors).
 *
 * - debug / info / warn / error. In production only warn and error go to the backend; in development everything
 *   goes to the console and nothing is sent (set VITE_LOG_TO_SERVER=true to try the reporting locally).
 * - Reports are queued and sent every 10 s or once 10 are waiting, and with navigator.sendBeacon when the tab is
 *   hidden or closed, so nothing is lost.
 * - The same error within 60 s is sent once; at most 50 reports per page load; offline reports wait for the
 *   connection to come back.
 * - Each report: message, trimmed stack, url (no query values) and route pattern, user id and type (never the
 *   email), the release stamped at build time, browser and viewport, the request id of a failed API call, and a
 *   small sanitized context.
 * - Never throws and never reports its own failures (its requests don't go through the API client either).
 */
import { matchPath } from "react-router-dom"

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000/api").replace(/\/$/, "")
export const CLIENT_LOGS_URL = `${API_URL}/misc/v1/client-logs/`
/** "<version>+<git commit>" from the build (vite.config.ts), or VITE_APP_VERSION when set */
export const RELEASE = __APP_RELEASE__

type Level = "debug" | "info" | "warn" | "error"
const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const IS_PROD = import.meta.env.PROD
const SEND_FROM = IS_PROD || import.meta.env.VITE_LOG_TO_SERVER === "true" ? LEVELS.warn : Infinity
const FLUSH_MS = 10_000
const BATCH = 10
const DEDUPE_MS = 60_000
const SESSION_MAX = 50
const STACK_MAX = 4000
const MESSAGE_MAX = 1000

// Keys whose values never leave the browser
const SENSITIVE = /(pass|token|authoriz|secret|card|cvc|cvv|address|phone|mobile|email|iban|signature|cookie)/i

export type LogExtra = {
  error?: unknown
  stack?: string
  requestId?: string | null
  context?: Record<string, unknown>
  /** Send even below the reporting level */
  force?: boolean
  [key: string]: unknown
}

type Report = {
  level: Level
  message: string
  stack: string
  url: string
  route: string
  release: string
  request_id?: string
  context: unknown
}

let queue: Report[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let sentCount = 0
let routePatterns: string[] = []
const recent = new Map<string, number>()
let getUser: () => { id?: number | null; type?: string | null } | null = () => null
let installed = false

/** A copy safe to send: sensitive keys removed, strings, arrays and depth capped. */
export function sanitize(value: unknown, depth = 0): unknown {
  try {
    if (depth > 4) return "…"
    if (value == null || typeof value === "number" || typeof value === "boolean") return value
    if (typeof value === "string") {
      return value
        .replace(/\b(Bearer\s+)[\w.-]+/gi, "$1***")
        .replace(/\b(pi|seti)_\w+_secret_\w+/g, "$1_***")
        .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
        .slice(0, 500)
    }
    if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitize(item, depth + 1))
    if (typeof value === "object") {
      const out: Record<string, unknown> = {}
      for (const key of Object.keys(value as object).slice(0, 30)) {
        out[key] = SENSITIVE.test(key) ? "***" : sanitize((value as Record<string, unknown>)[key], depth + 1)
      }
      return out
    }
    return String(value).slice(0, 200)
  } catch {
    return "[unloggable]"
  }
}

/** The app's route patterns (e.g. "/product/:slug"), so reports group by page instead of by id. */
export function setRoutePatterns(patterns: string[]) {
  routePatterns = patterns.filter(Boolean)
}

/** Reads the signed-in user's id and type (never the email). */
export function setUserGetter(fn: typeof getUser) {
  getUser = fn
}

function currentRoute(pathname: string) {
  try {
    return routePatterns.find((pattern) => matchPath({ path: pattern, end: true }, pathname)) ?? pathname.replace(/\/\d+(?=\/|$)/g, "/:id")
  } catch {
    return ""
  }
}

function browserInfo() {
  try {
    const ua = navigator.userAgent || ""
    const tests: [string, RegExp][] = [
      ["Edge", /Edg\/(\d+)/],
      ["Opera", /OPR\/(\d+)/],
      ["Chrome", /Chrome\/(\d+)/],
      ["Firefox", /Firefox\/(\d+)/],
      ["Safari", /Version\/(\d+).*Safari/],
    ]
    const found = tests.map(([name, re]) => [name, ua.match(re)?.[1]] as const).find(([, v]) => v)
    return { browser: found ? `${found[0]} ${found[1]}` : "Other", viewport: `${window.innerWidth}x${window.innerHeight}`, online: navigator.onLine }
  } catch {
    return {}
  }
}

const trimStack = (stack: unknown) => (stack ? String(stack).split("\n").slice(0, 25).join("\n").slice(0, STACK_MAX) : "")

function build(level: Level, message: string, extra: LogExtra): Report {
  const error = extra.error instanceof Error ? extra.error : null
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { error: _error, stack, requestId, context, force, ...rest } = extra
  const pathname = window.location?.pathname || ""
  let user: { id?: number | null; type?: string | null }
  try {
    user = getUser() ?? {}
  } catch {
    user = {}
  }
  return {
    level,
    message: String(message || error?.message || "Unknown error").slice(0, MESSAGE_MAX),
    stack: trimStack(stack || error?.stack || ""),
    url: `${window.location?.origin || ""}${pathname}`,
    route: currentRoute(pathname),
    release: RELEASE,
    request_id: requestId || undefined,
    context: sanitize({ ...rest, ...(context ?? {}), ...browserInfo(), user_id: user.id ?? null, user_type: user.type ?? null }),
  }
}

function send(items: Report[], useBeacon = false) {
  try {
    if (!items.length) return
    const body = JSON.stringify({ items })
    if (useBeacon && navigator.sendBeacon) {
      // text/plain: no CORS preflight, which a closing page can't wait for
      if (navigator.sendBeacon(CLIENT_LOGS_URL, new Blob([body], { type: "text/plain;charset=UTF-8" }))) return
    }
    fetch(CLIENT_LOGS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body, keepalive: true, credentials: "omit" }).catch(() => {
      // Offline or the server is down: try again later (once), never report this failure
      queue = items.concat(queue).slice(0, BATCH * 2)
    })
  } catch {
    /* never throw */
  }
}

export function flush(useBeacon = false) {
  try {
    if (timer) clearTimeout(timer)
    timer = null
    if (!queue.length) return
    if (!navigator.onLine && !useBeacon) {
      timer = setTimeout(() => flush(), FLUSH_MS)
      return
    }
    send(queue.splice(0, 20), useBeacon)
    if (queue.length) timer = setTimeout(() => flush(), FLUSH_MS)
  } catch {
    /* never throw */
  }
}

function enqueue(report: Report) {
  const key = `${report.level}|${report.message}|${report.stack.split("\n")[1] ?? ""}`
  const now = performance.now()
  const last = recent.get(key)
  if (last !== undefined && now - last < DEDUPE_MS) return
  recent.set(key, now)
  if (recent.size > 200) recent.delete(recent.keys().next().value as string)
  if (sentCount >= SESSION_MAX) return
  sentCount += 1
  queue.push(report)
  if (queue.length >= BATCH) flush()
  else if (!timer) timer = setTimeout(() => flush(), FLUSH_MS)
}

function log(level: Level, message: string, extra?: LogExtra) {
  try {
    if (!IS_PROD) {
      const out = level === "error" ? console.error : level === "warn" ? console.warn : console.info
      out(`[${level}]`, message, extra ?? "")
    }
    if (LEVELS[level] < SEND_FROM && !extra?.force) return
    enqueue(build(level, message, extra ?? {}))
  } catch {
    /* never throw */
  }
}

export const logger = {
  debug: (message: string, extra?: LogExtra) => log("debug", message, extra),
  info: (message: string, extra?: LogExtra) => log("info", message, extra),
  warn: (message: string, extra?: LogExtra) => log("warn", message, extra),
  error: (message: string, extra?: LogExtra) => log("error", message, extra),
  flush,
}

/** window errors and unhandled rejections go to logger.error; flush when the page hides; resend when back online. */
export function installGlobalHandlers() {
  if (installed || typeof window === "undefined") return
  installed = true
  window.addEventListener("error", (event) => {
    try {
      // A failed <script> / <img> load has no error object
      if (!event.error && event.target && event.target !== window) return
      log("error", event.message || event.error?.message || "Script error", {
        error: event.error,
        context: { source: "window.onerror", file: event.filename, line: event.lineno, column: event.colno },
      })
    } catch {
      /* never throw */
    }
  })
  window.addEventListener("unhandledrejection", (event) => {
    try {
      const reason = event.reason
      // API failures are reported by the API client with their request id
      if (reason && typeof reason === "object" && (reason as Error).name === "ApiError") return
      if (reason && typeof reason === "object" && (reason as Error).name === "AbortError") return
      log("error", (reason as Error)?.message || String(reason || "Unhandled promise rejection"), {
        error: reason instanceof Error ? reason : undefined,
        context: { source: "unhandledrejection" },
      })
    } catch {
      /* never throw */
    }
  })
  window.addEventListener("pagehide", () => flush(true))
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true)
  })
  window.addEventListener("online", () => flush())
}

export default logger
