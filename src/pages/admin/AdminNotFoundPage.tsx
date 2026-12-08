import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"

export default function AdminNotFoundPage() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-8 text-center shadow-soft">
      <h1 className="text-2xl">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">This admin page doesn't exist. Use the menu to find what you need.</p>
      <Button className="mt-6 h-10 px-5" asChild>
        <Link to="/admin">Go to dashboard</Link>
      </Button>
    </div>
  )
}
