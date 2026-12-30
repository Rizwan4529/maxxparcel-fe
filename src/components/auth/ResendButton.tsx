import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { resendVerification } from "@/lib/auth"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

/** Emails a new verification link (rate limits and their messages come from the server). */
export function ResendButton({ email, compact, className }: { email: string; compact?: boolean; className?: string }) {
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    try {
      const { message } = await resendVerification(email)
      toast.success(message || "We sent you a new link.")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button
      size={compact ? "sm" : "xl"}
      variant={compact ? "outline" : "default"}
      className={cn(compact ? "h-8 bg-card" : "h-12 w-full", className)}
      onClick={send}
      disabled={busy}
    >
      {busy && <Loader2 className={cn("animate-spin", compact ? "size-3.5" : "size-5")} aria-hidden />}
      {compact ? "Resend link" : "Send the link again"}
    </Button>
  )
}
