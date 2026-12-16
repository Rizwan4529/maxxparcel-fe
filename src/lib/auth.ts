import { api, apiRequest, ApiError } from "@/lib/api"
import { useAuthStore, type AuthUser } from "@/stores/auth"

/** Password rules the backend enforces (8+ characters, upper and lower case, a number and a symbol). */
export const PASSWORD_HINT = "At least 8 characters, with an uppercase and a lowercase letter, a number and a symbol."

export function passwordProblem(password: string) {
  if (password.length < 8) return "Use at least 8 characters."
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) return "Add an uppercase and a lowercase letter."
  if (!/\d/.test(password)) return "Add a number."
  if (!/[^A-Za-z0-9]/.test(password)) return "Add a symbol, like ! or #."
  return null
}

type LoginAnswer = AuthUser & { access_token: string; refresh_token: string }

/** Thrown when the password is right but the email isn't verified yet (a new link was emailed). */
export class EmailNotVerifiedError extends ApiError {}

export async function login(email: string, password: string, rememberMe = true) {
  try {
    const { data } = await apiRequest<LoginAnswer>("user/v1/login/", {
      method: "POST",
      body: { username: email.trim().toLowerCase(), password, remember_me: rememberMe },
      auth: false,
    })
    if (data.type && data.type !== "Customer") {
      // Staff accounts sign in to the admin, not the store
      throw new ApiError("This is a staff account. Sign in from the admin instead.", 403)
    }
    const { access_token, refresh_token, ...user } = data
    useAuthStore.getState().signIn(user, access_token, refresh_token)
    return user
  } catch (error) {
    if (error instanceof ApiError && (error.data as { email_verification_required?: boolean })?.email_verification_required) {
      throw new EmailNotVerifiedError(error.message, error.status, error.data)
    }
    throw error
  }
}

export async function logout() {
  const { refreshToken, clear } = useAuthStore.getState()
  // Signed out here even if the server can't be reached; the refresh token is revoked when it can
  if (refreshToken) await api("user/v1/logout/", { method: "POST", body: { refresh_token: refreshToken } }).catch(() => null)
  clear()
}

export type SignupInput = { firstName: string; lastName: string; email: string; password: string; newsletter: boolean }

export async function signup({ firstName, lastName, email, password, newsletter }: SignupInput) {
  const address = email.trim().toLowerCase()
  return apiRequest("user/v1/signup/", {
    method: "POST",
    auth: false,
    body: {
      username: address,
      email: address,
      password,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
      newsletter_opt_in: newsletter,
      newsletter_consent_text: newsletter ? "Email me new products, auctions and deals" : "",
    },
  })
}

export const resendVerification = (email: string) =>
  apiRequest<{ resend_available_in?: number }>("user/v1/resend/link/", {
    method: "POST",
    auth: false,
    body: { email: email.trim().toLowerCase() },
  })

export const forgotPassword = (email: string) =>
  apiRequest("user/v1/forget/password/", { method: "POST", auth: false, body: { email: email.trim().toLowerCase() } })

export type VerifyLinkAnswer = {
  token: string
  /** A password reset link: ask for a new password */
  redirect_password: boolean
  /** A staff invitation: ask for a password to activate the account */
  redirect_activate_account: boolean
  /** A customer's email is now verified */
  redirect_login: boolean
  /** A staff account: back to the admin sign-in afterwards */
  staff?: boolean
}

export const verifyLink = (token: string) =>
  apiRequest<VerifyLinkAnswer>("user/v1/verify/link/", { method: "POST", auth: false, body: { token } })

export const resetPassword = (token: string, password: string) =>
  apiRequest("user/v1/reset/password/", {
    method: "POST",
    auth: false,
    body: { token, new_password: password, confirm_password: password },
  })

export const activateAccount = (token: string, password: string) =>
  apiRequest("user/v1/account/activate/", {
    method: "POST",
    auth: false,
    body: { token, new_password: password, confirm_password: password },
  })

export type Profile = Pick<AuthUser, "id" | "first_name" | "last_name" | "full_name" | "email" | "mobile">

export async function updateProfile(patch: Partial<Pick<Profile, "first_name" | "last_name" | "mobile">>) {
  const { data, message } = await apiRequest<Profile>("user/v1/profile/", { method: "PATCH", body: patch })
  useAuthStore.getState().setUser(data)
  return message
}

export const changePassword = (oldPassword: string, newPassword: string) =>
  apiRequest("user/v1/change/password/", {
    method: "POST",
    body: { old_password: oldPassword, new_password: newPassword, confirm_password: newPassword },
  })

/** Where to go after signing in: the ?next= page when it is one of ours, else the account page. */
export function safeNext(next: string | null, fallback = "/account") {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback
}
