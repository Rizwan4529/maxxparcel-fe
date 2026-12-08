import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { inputClass } from "@/components/checkout/Fields"
import { customers } from "@/data/admin"
import { countryName } from "@/lib/checkout-schema"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
type SortKey = "spent" | "orders" | "joined"

export default function CustomersPage() {
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<SortKey>("spent")

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return customers
      .filter((c) => !q || `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(q))
      .sort((a, b) => (sort === "joined" ? b.joined.localeCompare(a.joined) : b[sort] - a[sort]))
  }, [query, sort])

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">{customers.length} customers.</p>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border bg-card p-3 shadow-soft">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="customer-search" className="sr-only">
            Search customers
          </label>
          <input
            id="customer-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email or city"
            className={cn(inputClass, "h-10 pl-9 text-sm")}
          />
        </div>
        <select
          aria-label="Sort customers"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className={cn(inputClass, "h-10 w-auto min-w-40 text-sm")}
        >
          <option value="spent">Most spent</option>
          <option value="orders">Most orders</option>
          <option value="joined">Newest</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <caption className="sr-only">Customers, {list.length} shown</caption>
            <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                <th scope="col" className="px-4 py-3 font-medium">Location</th>
                <th scope="col" className="px-4 py-3 font-medium">Customer since</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Orders</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total spent</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground" aria-hidden>
                        {c.name.split(" ").map((n) => n[0]).join("")}
                      </span>
                      <div>
                        <p className="font-semibold">{c.name}</p>
                        <a href={`mailto:${c.email}`} className="text-xs text-muted-foreground hover:text-primary">
                          {c.email}
                        </a>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {c.city}, {countryName(c.country)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{dateFmt.format(new Date(c.joined))}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.orders}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatPrice(c.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length === 0 && <p className="px-6 py-12 text-center text-sm text-muted-foreground">No customers match this search.</p>}
      </div>
    </div>
  )
}
