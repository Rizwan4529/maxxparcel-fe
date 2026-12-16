import { adminRequest } from "@/lib/admin/api"

/** Admin people API: customers (with order totals and account actions), staff and roles. */

export const CUSTOMERS_KEY = ["admin", "customers"]
export const STAFF_KEY = ["admin", "staff"]
export const ROLES_KEY = ["admin", "roles"]

type Q = Record<string, string | number>

export type AuditEntry = {
  id: number
  created_at: string
  actor_type: string
  actor_repr: string
  action: string
  action_label: string
  severity: string
  target_type: string
  target_repr: string
  message: string
}

/* ---------- Customers ---------- */

export type CustomerState = "Active" | "Unverified" | "Locked" | "Deactivated"
export type NewsletterStatus = "pending" | "confirmed" | "unsubscribed" | null

export type CustomerRow = {
  id: number
  user_id: number
  full_name: string
  email: string
  mobile: string | null
  profile_image: string | null
  is_verified: boolean
  deactivated: boolean
  locked: boolean
  state: CustomerState
  joined_at: string
  last_login: string | null
  order_count: number
  total_spent: string
  last_order_at: string | null
  newsletter: NewsletterStatus
}

export type CustomerAddress = {
  id: number
  label: string
  full_name: string
  phone: string
  address: string
  address_2: string
  city_name: string
  state_name: string
  postal_code: string
  is_default: boolean
  country: { name: string } | null
}

export type CustomerDetail = CustomerRow & {
  first_name: string
  last_name: string
  country: string | null
  login_attempts: number
  has_stripe_customer: boolean
  addresses: CustomerAddress[]
  refunded_total: string
  orders: { id: number; order_number: string; created_at: string; type: string; total_amount: string; status: string; status_label: string; payment_state: string }[]
  all_orders_count: number
  bids: {
    count: number
    lots: number
    won: number
    recent: { id: number; amount: number; status: string; created_at: string; product: string | null; auction: string | null; auction_id: number }[]
  }
  wishlist_count: number
  notifications: { count: number; unread: number; recent: { id: number; title: string; created_at: string; is_read: boolean }[] }
  newsletter_detail: { status: string; source: string; confirmed_at: string | null; unsubscribed_at: string | null; topics: string[] } | null
  activity: AuditEntry[]
}

export type CustomerAction = "deactivate" | "reactivate" | "unlock" | "resend_verification" | "password_reset"

export const listCustomers = (query: Q, signal?: AbortSignal) => adminRequest<CustomerRow[]>("user/v1/customer/admin/", { query, signal })
export const getCustomer = (id: number | string, signal?: AbortSignal) =>
  adminRequest<CustomerDetail>("user/v1/customer/admin/", { query: { id }, signal }).then((r) => r.data)
export const customerAction = (id: number, action: CustomerAction) =>
  adminRequest<CustomerRow>("user/v1/customer/admin/action/", { method: "POST", query: { id }, body: { action } })

/* ---------- Staff ---------- */

export type StaffStatus = "Invited" | "Active" | "Deactivated"
export type RoleRef = { id: number; name: string; code_name: string }
export type StaffMember = {
  id: number
  user_id: number
  status: StaffStatus
  first_name: string
  last_name: string
  full_name: string
  email: string
  mobile: string | null
  profile_image: string | null
  role: RoleRef | null
  deactivated: boolean
  created_at: string
  created_by: string | null
  last_login: string | null
}

export const listStaff = (query: Q, signal?: AbortSignal) => adminRequest<StaffMember[]>("user/v1/", { query, signal })
export const inviteStaff = (body: FormData) => adminRequest<StaffMember>("user/v1/", { method: "POST", body })
export const updateStaff = (id: number, body: FormData | Record<string, unknown>) => adminRequest<StaffMember>("user/v1/", { method: "PATCH", query: { id }, body })
export const toggleStaff = (id: number) => adminRequest<StaffMember>("user/v1/toggle/", { method: "DELETE", query: { id } })
export const removeStaff = (id: number) => adminRequest("user/v1/", { method: "DELETE", query: { id } })
export const resendInvite = (id: number) => adminRequest("user/v1/invite/resend/", { method: "POST", query: { id } })

/* ---------- Roles ---------- */

export type RoleStaff = { id: number; employee_id: number | null; name: string; email: string; deactivated: boolean; profile_image: string | null }
export type RoleRow = RoleRef & {
  description: string
  is_super: boolean
  permission_count: number
  staff: RoleStaff[]
  staff_count: number
  created_at: string
  updated_at: string
}
export type RoleDetail = RoleRef & {
  description: string
  is_super: boolean
  permissions: { id: number; name: string; code_name: string }[]
  staff: RoleStaff[]
  updated_at: string
}
export type PermissionItem = { id: number; name: string; code_name: string; module_name: string; module_label: string | null; description: string }

export const listRoles = (query: Q, signal?: AbortSignal) => adminRequest<RoleRow[]>("user/v1/role/", { query: { ...query, api_type: "list" }, signal })
export const getRole = (id: number | string, signal?: AbortSignal) => adminRequest<RoleDetail>("user/v1/role/", { query: { id }, signal }).then((r) => r.data)
export const saveRole = (id: number | null, body: { name: string; code_name: string; description: string; permissions: number[] }) =>
  adminRequest<RoleDetail>("user/v1/role/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deleteRole = (id: number) => adminRequest("user/v1/role/", { method: "DELETE", query: { id } })
export const duplicateRole = (id: number) => adminRequest<RoleDetail>("user/v1/role/duplicate/", { method: "POST", query: { id } })
export const listPermissions = (signal?: AbortSignal) =>
  adminRequest<Record<string, PermissionItem[]>>("user/v1/permission/", { signal }).then((r) => Object.values(r.data).flat())
