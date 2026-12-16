import { adminRequest } from "@/lib/admin/api"
import type { AnnouncementTone } from "@/lib/content"
import { parseApiDate } from "@/lib/format"

/** Admin content API: blog posts and categories, FAQs, the contact inbox and the store's pages. */

type Q = Record<string, string | number>

export const POSTS_KEY = ["admin", "blog"]
export const BLOG_CATEGORIES_KEY = ["admin", "blog-categories"]
export const FAQS_KEY = ["admin", "faqs"]
export const INBOX_KEY = ["admin", "inbox"]
export const SUBJECTS_KEY = ["admin", "contact-subjects"]
export const BUSINESS_KEY = ["admin", "business"]

/** Text without tags (for previews and counts). */
export const plainText = (html: string | null | undefined) =>
  (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()

/* ---------- Blog ---------- */

export type PostStatus = "Draft" | "Publish"
export type BlogCategoryRow = { id: number; name: string; description: string | null; status: "Active" | "Inactive"; created_at: string; updated_at: string }
export type PostRow = {
  id: number
  title: string | null
  description: string | null
  image: string | null
  category: { id: number; name: string } | null
  status: PostStatus
  published_at: string | null
  author: string | null
  content: string | null
  visibility: "Highlight" | "Normal"
  seo_title: string
  seo_description: string
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export type PostState = "Draft" | "Scheduled" | "Published"

/** Draft, Published, or Scheduled (published with a date still ahead: hidden on the blog until then). */
export function postState(p: Pick<PostRow, "status" | "published_at">, now = Date.now()): PostState {
  if (p.status !== "Publish") return "Draft"
  return p.published_at && parseApiDate(p.published_at).getTime() > now ? "Scheduled" : "Published"
}

export const listPosts = (query: Q, signal?: AbortSignal) => adminRequest<PostRow[]>("marketplace/v1/news/update/", { query, signal })
export const getPost = (id: number | string, signal?: AbortSignal) => adminRequest<PostRow>("marketplace/v1/news/update/", { query: { id }, signal }).then((r) => r.data)
export const savePost = (id: number | null, body: FormData) =>
  adminRequest<PostRow>("marketplace/v1/news/update/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deletePost = (id: number) => adminRequest("marketplace/v1/news/update/", { method: "DELETE", query: { id } })

export const listBlogCategories = (signal?: AbortSignal) =>
  adminRequest<BlogCategoryRow[]>("marketplace/v1/news/update/category/", { query: { limit: 200, offset: 0, order_by: "name", order: "asc" }, signal }).then((r) => r.data)
export const saveBlogCategory = (id: number | null, body: { name: string; description: string; status: string }) =>
  adminRequest<BlogCategoryRow>("marketplace/v1/news/update/category/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deleteBlogCategory = (id: number) => adminRequest("marketplace/v1/news/update/category/", { method: "DELETE", query: { id } })

/* ---------- FAQs ---------- */

export type FaqStatus = "Published" | "Archived"
export type FaqRow = { id: number; question: string; answer: string; status: FaqStatus; category: string; sort_order: number; updated_at: string; updated_by: string | null }

export const listFaqs = (signal?: AbortSignal) =>
  adminRequest<FaqRow[]>("misc/v1/faq/", { query: { limit: 1000, offset: 0, order_by: "sort_order", order: "asc" }, signal }).then((r) => r.data)
export const saveFaq = (id: number | null, body: Partial<Pick<FaqRow, "question" | "answer" | "status" | "category" | "sort_order">>) =>
  adminRequest<FaqRow>("misc/v1/faq/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deleteFaq = (id: number) => adminRequest("misc/v1/faq/", { method: "DELETE", query: { id } })
export const reorderFaqs = (ids: number[]) => adminRequest("misc/v1/faq/reorder/", { method: "PATCH", body: { ids } })

/* ---------- Contact inbox ---------- */

export type ContactStatus = "New" | "Replied" | "Closed"
export type ContactSubject = { id: number; name: string; description: string | null }
export type ContactMessage = {
  id: number
  status: ContactStatus
  full_name: string
  email: string
  mobile: string | null
  subject: ContactSubject
  message: string
  created_at: string
  updated_at: string
  replies: { id: number; message: string; created_at: string; created_by: string | null }[]
}

export const listMessages = (query: Q, signal?: AbortSignal) => adminRequest<ContactMessage[]>("misc/v1/contactus/", { query, signal })
export const replyToMessage = (id: number, message: string) => adminRequest<ContactMessage>("misc/v1/contactus/reply/", { method: "POST", query: { id }, body: { message } })
export const setMessageStatus = (id: number, status: ContactStatus) => adminRequest<ContactMessage>("misc/v1/contactus/status/", { method: "PATCH", query: { id }, body: { status } })
export const deleteMessage = (id: number) => adminRequest("misc/v1/contactus/", { method: "DELETE", query: { id } })

export const listSubjects = (signal?: AbortSignal) =>
  adminRequest<ContactSubject[]>("misc/v1/contactus/subject/", { query: { limit: 200, offset: 0, order_by: "name", order: "asc" }, signal }).then((r) => r.data)
export const saveSubject = (id: number | null, body: { name: string; description: string }) =>
  adminRequest<ContactSubject>("misc/v1/contactus/subject/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deleteSubject = (id: number) => adminRequest("misc/v1/contactus/subject/", { method: "DELETE", query: { id } })

/* ---------- Pages and announcement bar (Business settings) ---------- */

export type PagesSettings = {
  page_returns: string
  page_shipping: string
  page_terms: string
  page_privacy: string
  announcement_enabled: boolean
  announcement_text: string
  announcement_link: string
  announcement_link_label: string
  announcement_tone: AnnouncementTone
  return_window_days: number | null
  support_email: string
  updated_at: string
}

export const getBusinessSettings = (signal?: AbortSignal) => adminRequest<PagesSettings>("misc/v1/business/", { signal }).then((r) => r.data)
export const saveBusinessSettings = (body: Partial<PagesSettings>) => adminRequest<PagesSettings>("misc/v1/business/", { method: "PATCH", body })
