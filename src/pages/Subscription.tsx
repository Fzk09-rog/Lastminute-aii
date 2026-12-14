import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { BadgeCheck, Check, Crown, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { formatINR } from "@/lib/upi"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Plan = { id: string; name: string; price_inr: number; duration_days: number }
type Pay = { id: string; plan_name: string; amount_inr: number; status: string; created_at: string; reference: string }

const features = [
  "All study materials and previous papers",
  "AI doubt solver with higher daily limits",
  "Notes, question sets and revision sheets",
  "AI mock tests and answer evaluator",
  "Study planner and audio revision",
]
const statusStyle: Record<string, string> = {
  approved: "bg-success/10 text-success", submitted: "bg-warning/15 text-[#8a6212]", awaiting_payment: "bg-bg text-slate",
  rejected: "bg-red-50 text-red-700", cancelled: "bg-bg text-slate", revoked: "bg-red-50 text-red-700",
}
const statusLabel: Record<string, string> = {
  approved: "Approved", submitted: "Verifying", awaiting_payment: "Not paid yet", rejected: "Rejected", cancelled: "Cancelled", revoked: "Revoked",
}

export default function Subscription() {
  const { user, isPremium } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState<Plan[]>([])
  const [validUntil, setValidUntil] = useState<string | null>(null)
  const [history, setHistory] = useState<Pay[]>([])
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    if (!user) return
    supabase.from("plans").select("id, name, price_inr, duration_days").eq("is_active", true).order("sort_order").then(({ data }) => setPlans((data as Plan[]) ?? []))
    supabase.from("subscriptions").select("current_period_end").eq("user_id", user.id).eq("status", "active").gt("current_period_end", new Date().toISOString()).order("current_period_end", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setValidUntil(data?.current_period_end ?? null))
    supabase.from("payments").select("id, plan_name, amount_inr, status, created_at, reference").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10)
      .then(({ data }) => setHistory((data as Pay[]) ?? []))
  }, [user])

  async function buy(planId: string) {
    setBusy(planId); setError("")
    const { data, error } = await supabase.rpc("create_payment_request", { p_plan: planId })
    if (error || !data) { setBusy(""); return setError(error?.message ?? "Could not start the payment.") }
    navigate(`/app/subscription/pay/${(data as { id: string }).id}`)
  }

  const inProgress = history.find((h) => h.status === "awaiting_payment" || h.status === "submitted")
  const daysLeft = validUntil ? Math.max(Math.ceil((new Date(validUntil).getTime() - Date.now()) / 86400000), 0) : 0

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">My Subscription</h1>
        <p className="mt-1 text-slate">Pay with any UPI app. Premium is switched on after we verify your payment.</p>
      </div>

      <Card className={cn(isPremium && "border-violet ring-1 ring-violet")}>
        <div className="flex items-center gap-4">
          <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl", isPremium ? "bg-violet text-white" : "bg-bg text-slate")}><Crown className="h-6 w-6" /></span>
          <div>
            <p className="text-lg font-semibold">{isPremium ? "Premium is active" : "You are on the Free plan"}</p>
            <p className="text-sm text-slate">{isPremium && validUntil ? `Valid until ${new Date(validUntil).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} (${daysLeft} days left). Buying again adds time after this.` : "Upgrade for all materials and higher AI limits."}</p>
          </div>
        </div>
      </Card>

      {inProgress && (
        <Link to={`/app/subscription/pay/${inProgress.id}`} className="flex items-center justify-between rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4 text-[15px]">
          <span><strong>{inProgress.plan_name}</strong> payment is {inProgress.status === "submitted" ? "being verified" : "waiting for you"}.</span>
          <span className="font-semibold text-violet">Continue</span>
        </Link>
      )}

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((p, i) => (
          <Card key={p.id} className={cn("flex flex-col", i === 1 && "border-violet ring-1 ring-violet")}>
            {i === 1 && <span className="mb-3 w-fit rounded-full bg-violet px-3 py-1 text-xs font-semibold text-white">Best value</span>}
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <p className="mt-2"><span className="text-4xl font-bold tracking-tight">{formatINR(Number(p.price_inr))}</span> <span className="text-slate">for {p.duration_days >= 150 ? "6 months" : `${p.duration_days} days`}</span></p>
            <ul className="mt-4 flex-1 space-y-2.5">
              {features.map((f) => <li key={f} className="flex gap-2.5 text-[15px]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{f}</li>)}
            </ul>
            <Button className="mt-5 w-full" size="lg" variant={i === 1 ? "primary" : "secondary"} disabled={!!busy} onClick={() => void buy(p.id)}>
              {busy === p.id && <Loader2 className="h-4 w-4 animate-spin" />}{isPremium ? "Add more time" : "Buy now"}
            </Button>
          </Card>
        ))}
      </div>

      {history.length > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-line">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{h.plan_name} · {formatINR(Number(h.amount_inr))}</span>
                  <span className="text-sm text-slate">{new Date(h.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {h.reference}</span>
                </span>
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", statusStyle[h.status])}>{h.status === "approved" && <BadgeCheck className="h-3.5 w-3.5" />}{statusLabel[h.status] ?? h.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
