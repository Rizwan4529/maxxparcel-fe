import { useState, type FormEvent } from "react"
import { toast } from "@/lib/toast"
import { errorMessage } from "@/lib/api"
import { subscribeNewsletter } from "@/lib/content"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * The newsletter sign-up forms (homepage block and footer). Double opt-in: the answer is always
 * "check your inbox", whether or not the email was already on the list.
 */
export function useNewsletterSignup(source: "home" | "footer") {
  const [email, setEmailValue] = useState("")
  // Honeypot: hidden from people, bots fill it in
  const [website, setWebsite] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const setEmail = (value: string) => {
    setEmailValue(value)
    if (error) setError(null)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!EMAIL_RE.test(value)) {
      setError("Enter a valid email address, like name@example.com.")
      return
    }
    setSending(true)
    try {
      const { message } = await subscribeNewsletter(value, source, website)
      setSentTo(value)
      setEmailValue("")
      toast.success(message || "Check your inbox to confirm your subscription")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return { email, setEmail, website, setWebsite, error, sending, sentTo, reset: () => setSentTo(null), onSubmit }
}
