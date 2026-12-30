import { ApiError } from "@/lib/api"

/** One item a normal delete refused (utils/delete_guard.py on the server) */
export type BlockedItem = {
  id: number
  name: string
  /** Why, in plain words: "In the live auction “Spring” with 4 bids" */
  reason: string
  /** What deleting anyway does: "The bids will be cancelled: nobody is charged and no winner is picked." */
  effect: string
  /** False: it stays blocked even with force (your own account, a role staff still have) */
  forceable: boolean
  /** Live bids or an unpaid win are affected: "I understand" must be ticked first */
  risky: boolean
}

/** The answer to a refused delete: nothing was deleted */
export type DeleteBlocked = { code: "delete_blocked"; total: number; blocked: BlockedItem[]; deletable: number[]; can_force: boolean; message: string }

/** The refused delete in an API error, or null when it failed for another reason */
export function blockedFrom(error: unknown): DeleteBlocked | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null
  const data = error.data as Partial<DeleteBlocked> | null
  if (!data || data.code !== "delete_blocked" || !Array.isArray(data.blocked)) return null
  return { code: "delete_blocked", total: data.total ?? data.blocked.length, blocked: data.blocked, deletable: data.deletable ?? [], can_force: !!data.can_force, message: error.message }
}

/** The query a delete sends: one id or a list, and the explicit force option */
export const deleteQuery = (ids: number[], force = false) => ({ id: ids.length === 1 ? ids[0] : JSON.stringify(ids), ...(force ? { force: "true" } : {}) })
