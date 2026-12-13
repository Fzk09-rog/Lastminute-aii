import { useEffect, useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"

type Limits = Record<"free" | "premium", Record<string, number>>
const FEATURES = [
  ["chat", "AI questions / day"], ["notes", "Notes generations / day"], ["questions", "Question sets / day"],
  ["revision", "Revision sheets / day"], ["mock_test", "Mock tests / day"], ["evaluation", "Answer evaluations / day"], ["planner", "Study plans / day"],
]
const isFreeId = (m: string) => m.endsWith(":free") || m === "openrouter/free"

type UsageRow = { feature: string; status: string; prompt_tokens: number | null; completion_tokens: number | null; cost_usd: number | null; created_at: string; model: string | null }

export default function AdminAI() {
  const [primary, setPrimary] = useState("")
  const [fallbacks, setFallbacks] = useState("")
  const [allowPaid, setAllowPaid] = useState(false)
  const [limits, setLimits] = useState<Limits | null>(null)
  const [weeklyFreeMock, setWeeklyFreeMock] = useState<number | "">(1)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [usage, setUsage] = useState<UsageRow[]>([])

  useEffect(() => {
    supabase.from("app_settings").select("key, value").in("key", ["ai_models", "ai_limits", "ai_limits_weekly"]).then(({ data }) => {
      for (const r of data ?? []) {
        if (r.key === "ai_models") { setPrimary(r.value.primary ?? ""); setFallbacks((r.value.fallbacks ?? []).join("\n")); setAllowPaid(!!r.value.allow_paid) }
        if (r.key === "ai_limits") setLimits(r.value as Limits)
        if (r.key === "ai_limits_weekly") setWeeklyFreeMock(r.value?.free?.mock_test ?? "")
      }
    })
    const since = new Date(Date.now() - 7 * 86400000).toISOString()
    supabase.from("ai_usage").select("feature, status, prompt_tokens, completion_tokens, cost_usd, created_at, model").gte("created_at", since).order("created_at", { ascending: false }).limit(5000).then(({ data }) => setUsage((data as UsageRow[]) ?? []))
  }, [])

  const fbList = fallbacks.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
  const paidModels = [primary.trim(), ...fbList].filter((m) => m && !isFreeId(m))

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!limits) return
    setMsg(null)
    if (!primary.trim()) return setMsg({ ok: false, text: "Enter a primary model ID." })
    for (const t of ["free", "premium"] as const) for (const [f] of FEATURES) {
      const n = limits[t][f]
      if (!Number.isInteger(n) || n < 0 || n > 1000) return setMsg({ ok: false, text: "Limits must be whole numbers from 0 to 1000." })
    }
    setBusy(true)
    const { error } = await supabase.from("app_settings").upsert([
      { key: "ai_models", value: { primary: primary.trim(), fallbacks: fbList, allow_paid: allowPaid } },
      { key: "ai_limits", value: limits },
      { key: "ai_limits_weekly", value: weeklyFreeMock === "" ? {} : { free: { mock_test: weeklyFreeMock } } },
    ], { onConflict: "key" })
    setBusy(false)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved. Changes apply to the next AI request." })
  }

  const totals = usage.reduce((a, u) => {
    a.requests += u.status === "ok" ? 1 : 0
    a.tokens += (u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0)
    a.cost += Number(u.cost_usd ?? 0)
    return a
  }, { requests: 0, tokens: 0, cost: 0 })
  const byFeature = Object.entries(usage.filter((u) => u.status === "ok").reduce<Record<string, number>>((a, u) => ({ ...a, [u.feature]: (a[u.feature] ?? 0) + 1 }), {}))
  const byDay = Object.entries(usage.filter((u) => u.status === "ok").reduce<Record<string, number>>((a, u) => {
    const d = new Date(u.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
    return { ...a, [d]: (a[d] ?? 0) + 1 }
  }, {}))

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">AI settings & usage</h1>

      <Card>
        <h2 className="text-lg font-semibold">Last 7 days</h2>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[["Requests", totals.requests], ["Tokens", totals.tokens.toLocaleString("en-IN")], ["Cost (USD)", `$${totals.cost.toFixed(4)}`]].map(([l, v]) => (
            <div key={l as string} className="rounded-xl border border-line p-4"><p className="text-sm text-slate">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>
          ))}
        </div>
        {usage.length > 0 && (
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="mb-1 font-medium">By feature</p>{byFeature.map(([f, n]) => <p key={f} className="flex justify-between border-b border-line py-1.5"><span>{f}</span><span>{n}</span></p>)}</div>
            <div><p className="mb-1 font-medium">By day</p>{byDay.map(([d, n]) => <p key={d} className="flex justify-between border-b border-line py-1.5"><span>{d}</span><span>{n}</span></p>)}</div>
          </div>
        )}
        <p className="mt-4 text-xs text-slate">Free models cost $0. OpenRouter also limits free models to 50 requests per day for your whole account (1,000 after buying $10 of credits).</p>
      </Card>

      <form onSubmit={save} className="space-y-5">
        <Card>
          <h2 className="text-lg font-semibold">Models</h2>
          <p className="mt-1 text-sm text-slate">Copy model IDs from openrouter.ai/models (filter by "Free"). Free IDs end in <code>:free</code>, or use <code>openrouter/free</code> to let OpenRouter choose.</p>
          <div className="mt-4 space-y-3">
            <div><label htmlFor="pm" className="mb-1.5 block text-sm font-medium">Primary model</label><input id="pm" value={primary} onChange={(e) => setPrimary(e.target.value)} className={inputClass} /></div>
            <div><label htmlFor="fb" className="mb-1.5 block text-sm font-medium">Fallback models (one per line, tried in order)</label><textarea id="fb" rows={3} value={fallbacks} onChange={(e) => setFallbacks(e.target.value)} className={`${inputClass} h-auto py-3`} /></div>
            <label className="flex min-h-11 items-center gap-2 text-[15px]"><input type="checkbox" checked={allowPaid} onChange={(e) => setAllowPaid(e.target.checked)} className="h-5 w-5 accent-violet" />Allow PAID models (costs real money)</label>
            {!allowPaid && paidModels.length > 0 && <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">These will be ignored because paid models are off: {paidModels.join(", ")}</p>}
            {allowPaid && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Paid models are ON. Make sure your OpenRouter account has a spending limit set.</p>}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Daily limits per student</h2>
          <p className="mt-1 text-sm text-slate">Resets at midnight IST. Admins use the Premium limits.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-bg p-4 text-[15px]">
            <label htmlFor="wk">Free plan mock tests per <strong>week</strong> (leave empty for no weekly cap):</label>
            <input id="wk" type="number" min={0} max={50} value={weeklyFreeMock} onChange={(e) => setWeeklyFreeMock(e.target.value === "" ? "" : parseInt(e.target.value, 10))} className="h-11 w-24 rounded-xl border border-line px-3" />
          </div>
          {limits && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[15px]">
                <thead><tr className="text-sm text-slate"><th className="py-2 font-medium">Feature</th><th className="py-2 font-medium">Free</th><th className="py-2 font-medium">Premium</th></tr></thead>
                <tbody>
                  {FEATURES.map(([f, label]) => (
                    <tr key={f} className="border-t border-line">
                      <td className="py-2 pr-3">{label}</td>
                      {(["free", "premium"] as const).map((t) => (
                        <td key={t} className="py-2 pr-3"><input type="number" min={0} max={1000} aria-label={`${label} ${t}`} value={limits[t][f] ?? 0} onChange={(e) => setLimits({ ...limits, [t]: { ...limits[t], [f]: e.target.value === "" ? NaN : parseInt(e.target.value, 10) } })} className="h-11 w-24 rounded-xl border border-line px-3" /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {msg && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}
        <Button type="submit" size="lg" disabled={busy || !limits}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save settings</Button>
      </form>
    </div>
  )
}
