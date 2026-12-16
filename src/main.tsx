import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"
import { startAccountSync } from "@/lib/account-sync"
import { startErrorReporting } from "@/lib/error-reporting"
import { router } from "@/router"

// Website errors are reported to the backend (admin: Client errors)
startErrorReporting(router.routes)

// Signed-in customers: cart and wishlist live on the server too
startAccountSync()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
