import { useLocation, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import type { Product } from "@/data/types"
import { useIsSignedIn } from "@/stores/auth"

/** "Place bid": signed-out visitors sign in first and come back to this lot. */
export function usePlaceBid(product: Product) {
  const signedIn = useIsSignedIn()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return () => {
    if (!signedIn) {
      navigate(`/login?next=${encodeURIComponent(pathname)}`)
      return
    }
    // The bid dialog (amount, card and address) arrives with bidding; until then point to the app
    toast.info("Online bidding is almost here", { description: `You'll be able to bid on ${product.title} from this page very soon.` })
  }
}
