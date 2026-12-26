import { ApiError, apiRequest, type ApiEnvelope } from "@/lib/api"
import { useAdminAuthStore, type AdminUser, type Permissions } from "@/stores/admin-auth"

type Options = Parameters<typeof apiRequest>[1]

/** The API with the staff member's session (never the shop customer's). */
export const adminRequest = <T>(path: string, options: Options = {}): Promise<ApiEnvelope<T>> =>
  apiRequest<T>(path, { ...options, session: "admin" })

export const adminApi = async <T>(path: string, options: Options = {}) => (await adminRequest<T>(path, options)).data

/* ---------- Signing in and out ---------- */

type LoginAnswer = AdminUser & {
  type: string
  access_token: string
  refresh_token: string
  permissions?: Permissions
}

/** The staff sign-in: the server refuses customer accounts ("This sign-in is for staff"). */
export async function adminLogin(email: string, password: string, remember: boolean) {
  const { data, message } = await apiRequest<LoginAnswer>("user/v1/login/", {
    method: "POST",
    auth: false,
    body: { username: email.trim().toLowerCase(), password, remember_me: remember, staff_only: true },
  })
  if (data.type === "Customer") throw new ApiError("This sign-in is for staff. Customers can sign in on the shop", 403)
  const { access_token, refresh_token, permissions = {}, ...rest } = data
  const user: AdminUser = {
    id: rest.id,
    first_name: rest.first_name,
    last_name: rest.last_name,
    full_name: rest.full_name,
    email: rest.email,
    mobile: rest.mobile,
    profile_image: rest.profile_image,
    role: typeof rest.role === "object" ? rest.role : null,
  }
  useAdminAuthStore.getState().signIn(user, permissions, access_token, refresh_token, remember)
  return message
}

export async function adminLogout() {
  const { refreshToken, clear } = useAdminAuthStore.getState()
  if (refreshToken) await adminApi("user/v1/logout/", { method: "POST", body: { refresh_token: refreshToken } }).catch(() => null)
  clear()
}

export type AdminProfile = AdminUser & { type: string; permissions?: Permissions; is_verified?: boolean }

/** Reloads the profile and the role's permissions (a role change applies on the next visit, no sign-in needed). */
export async function loadAdminProfile() {
  const profile = await adminApi<AdminProfile>("user/v1/profile/")
  const { permissions, type, ...user } = profile
  if (type === "Customer") {
    useAdminAuthStore.getState().clear()
    return null
  }
  useAdminAuthStore.getState().setProfile(user, permissions ?? {})
  return profile
}

/** Saves the staff member's own profile: JSON for fields (profile_image: null removes the photo), FormData for a new photo. */
export async function updateAdminProfile(patch: Partial<Pick<AdminUser, "first_name" | "last_name" | "mobile" | "system_alerts" | "profile_image" | "simple_mode">> | FormData) {
  const { data, message } = await adminRequest<AdminProfile>("user/v1/profile/", { method: "PATCH", body: patch })
  const { permissions, ...rest } = data
  const user: AdminUser = { ...rest }
  delete (user as Partial<AdminProfile>).type
  useAdminAuthStore.getState().setProfile(user, permissions)
  return message
}

export const changeAdminPassword = (oldPassword: string, newPassword: string) =>
  adminRequest("user/v1/change/password/", {
    method: "POST",
    body: { old_password: oldPassword, new_password: newPassword, confirm_password: newPassword },
  })

/* ---------- Shell: badges, search, notifications ---------- */

/** Only the counts the role can open are present. */
export type Attention = { contact_new?: number; requests_open?: number; orders_to_ship?: number; services_to_start?: number; out_of_stock?: number }

export const getAttention = () => adminApi<Attention>("analytics/v1/attention/admin/")

export type SearchResults = {
  orders?: { id: number; order_number: string; status: string; type: string; total_amount: string; customer_email: string | null }[]
  customers?: { id: number; user_id: number; full_name: string; email: string; status: string }[]
  products?: { id: number; title: string; slug: string; sku: string; status: string; availability: string }[]
}

export const adminSearch = (q: string, signal?: AbortSignal) =>
  adminApi<SearchResults>("analytics/v1/search/admin/", { query: { q }, signal })

export type StaffNotification = {
  id: number
  title: string
  body: string
  is_read: boolean
  url: string
  metadata: Record<string, unknown>
  created_at: string
}

export const getStaffNotifications = () =>
  adminApi<{ unread_count: number; latest: StaffNotification[] }>("notifications/v1/summary/", { query: { limit: 8 } })

export const markStaffNotificationRead = (id: number) =>
  adminApi<{ unread_count: number }>("notifications/v1/read/", { method: "PATCH", query: { id } })

export const markAllStaffNotificationsRead = () =>
  adminApi<{ unread_count: number }>("notifications/v1/read/", { method: "PATCH", query: { all: true } })

/* ---------- Uploads ---------- */

/** Uploads one image (misc/v1/upload/image/) and returns its URL. */
export async function uploadImage(file: File) {
  const body = new FormData()
  body.append("image", file)
  const { data } = await adminRequest<{ url: string }>("misc/v1/upload/image/", { method: "POST", body })
  return data.url
}
