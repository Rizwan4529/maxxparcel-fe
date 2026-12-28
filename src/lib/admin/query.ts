import { QueryClient, useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorMessage, type ApiEnvelope } from "@/lib/api"

/** The counts on the menu and the home page: any change can move them */
export const ATTENTION_KEY = ["admin", "attention"]

/** One cache for the admin (the storefront keeps its own fetching). */
export const adminQueryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
  },
})

/**
 * A create / update / delete that shows the server's message as a toast (success or error), like Bidalot's baseApi,
 * then refreshes the given queries.
 */
export function useAdminMutation<TVars, TData = unknown>(
  run: (vars: TVars) => Promise<ApiEnvelope<TData>>,
  { invalidate = [], onSuccess }: { invalidate?: QueryKey[]; onSuccess?: (data: TData, vars: TVars) => void } = {},
) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: async ({ message, data }, vars) => {
      if (message) toast.success(message)
      await Promise.all([...invalidate, ATTENTION_KEY].map((queryKey) => client.invalidateQueries({ queryKey })))
      onSuccess?.(data, vars)
    },
    onError: (error) => {
      const message = errorMessage(error)
      if (message) toast.error(message)
    },
  })
}
