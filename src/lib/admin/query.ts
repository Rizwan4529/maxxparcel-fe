import { QueryClient, useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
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

/**
 * Runs a one-item call for each ticked item, one after the other, for lists whose server has no "several at once" call.
 * What worked stays done: if some fail, the message says how many and why.
 */
export async function runForEach<T>(items: T[], run: (item: T) => Promise<unknown>, done: (count: number) => string): Promise<ApiEnvelope<null>> {
  const errors: unknown[] = []
  for (const item of items) {
    try {
      await run(item)
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length && errors.length === items.length) throw errors[0]
  if (errors.length) toast.error(`${errors.length} of ${items.length} couldn't be changed. ${errorMessage(errors[0])}`)
  return { data: null, message: done(items.length - errors.length) } as ApiEnvelope<null>
}
