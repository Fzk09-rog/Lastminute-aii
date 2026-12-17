import { useEffect, useState } from "react"
import { Loader2, Wallet } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { formatINR } from "@/lib/upi"
import { Card, Chip, EmptyState } from "@/components/ui/misc"

type Sub = { id: string; user_name: string | null; user_email: string | null; plan: string; status: string; current_period_end: string; created_at: string; amount_inr: number | null; source: string }
const d = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })

export default function AdminSubscriptions() {
  const [filter, setFilter] = useState<"active" | "ended" | "all">("active")
  const [rows, setRows] = useState<Sub[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  useEffect(() => {
    setLoading(true)
    supabase.rpc("admin_list_subscriptions", { p_filter: filter }).then(({ data, error }) => { setError(error?.message ?? ""); setRows((data as Sub[]) ?? []); setLoading(false) })
  }, [filter])
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Subscriptions</h1>
      <div className="flex gap-2"><Chip active={filter === "active"} onClick={() => setFilter("active")}>Active</Chip><Chip active={filter === "ended"} onClick={() => setFilter("ended")}>Ended</Chip><Chip active={filter === "all"} onClick={() => setFilter("all")}>All</Chip></div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <div className="grid h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div> : rows.length === 0 ? <EmptyState icon={Wallet} title="Nothing here" text="Subscriptions appear after a payment is approved or you give Premium from the Students page." /> : (
        <Card className="!p-0"><ul className="divide-y divide-line">
          {rows.map((r) => {
            const live = r.status === "active" && new Date(r.current_period_end) > new Date()
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:px-6">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.user_name || r.user_email}</p>
                  <p className="truncate text-sm text-slate">{r.user_email} · {r.plan}{r.amount_inr ? ` · ${formatINR(Number(r.amount_inr))}` : ""} · {r.source === "manual" ? "given by admin" : "paid"} · started {d(r.created_at)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${live ? "bg-success/10 text-success" : "bg-bg text-slate"}`}>{live ? `Until ${d(r.current_period_end)}` : r.status === "active" ? `Ended ${d(r.current_period_end)}` : "Cancelled"}</span>
              </li>
            )
          })}
        </ul></Card>
      )}
    </div>
  )
}
