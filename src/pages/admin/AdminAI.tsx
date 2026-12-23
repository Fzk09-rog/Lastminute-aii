import { useEffect, useState, type FormEvent } from "react"
import { ArrowDown, ArrowUp, CheckCircle2, Loader2, Plus, PlugZap, Search, Sparkles, Trash2, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { PROVIDER_IDS, PROVIDER_INFO, suggestModel } from "@/features/ai/providers"
import { Button } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Limits = Record<"free" | "premium", Record<string, number>>
type Route = { provider: string; model: string; enabled: boolean; tier: "free" | "paid" }
type ProviderStatus = { id: string; label: string; secret: string; configured: boolean }
type Test = { busy: boolean; ok?: boolean; text?: string }
type ModelList = { busy?: boolean; models?: string[]; total?: number; error?: string }

const FEATURES = [
  ["chat", "AI questions / day"], ["notes", "Notes generations / day"], ["questions", "Question sets / day"],
  ["revision", "Revision sheets / day"], ["mock_test", "Mock tests / day"], ["evaluation", "Answer evaluations / day"], ["planner", "Study plans / day"],
]
type UsageRow = { feature: string; status: string; prompt_tokens: number | null; completion_tokens: number | null; cost_usd: number | null; created_at: string; model: string | null; provider?: string | null }

export default function AdminAI() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [allowPaid, setAllowPaid] = useState(false)
  const [chainMissing, setChainMissing] = useState(false)
  const [status, setStatus] = useState<ProviderStatus[] | null>(null)
  const [statusError, setStatusError] = useState("")
  const [tests, setTests] = useState<Record<number, Test>>({})
  const [lists, setLists] = useState<Record<string, ModelList>>({})
  const [showAll, setShowAll] = useState(false)
  const [limits, setLimits] = useState<Limits | null>(null)
  const [weeklyFreeMock, setWeeklyFreeMock] = useState<number | "">(1)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [usage, setUsage] = useState<UsageRow[]>([])

  useEffect(() => {
    supabase.from("app_settings").select("key, value").in("key", ["ai_chain", "ai_models", "ai_limits", "ai_limits_weekly"]).then(({ data }) => {
      const rows = data ?? []
      const chain = rows.find((r) => r.key === "ai_chain")?.value
      const legacy = rows.find((r) => r.key === "ai_models")?.value
      if (chain?.routes) { setRoutes(chain.routes as Route[]); setAllowPaid(!!chain.allow_paid) }
      else {
        setChainMissing(true)
        const list = [legacy?.primary, ...(legacy?.fallbacks ?? [])].filter(Boolean) as string[]
        setRoutes(list.map((model) => ({ provider: "openrouter", model, enabled: true, tier: "free" as const })))
        setAllowPaid(!!legacy?.allow_paid)
      }
      const lim = rows.find((r) => r.key === "ai_limits")?.value
      if (lim) setLimits(lim as Limits)
      setWeeklyFreeMock(rows.find((r) => r.key === "ai_limits_weekly")?.value?.free?.mock_test ?? "")
    })
    supabase.functions.invoke("ai", { body: { action: "provider_status" } }).then(({ data, error }) => {
      if (error || !data?.providers) setStatusError("Could not read provider status. Deploy the newest AI function (Edge Functions > ai > Code).")
      else setStatus(data.providers as ProviderStatus[])
    })
    const since = new Date(Date.now() - 7 * 86400000).toISOString()
    ;(async () => {
      const q = (cols: string) => supabase.from("ai_usage").select(cols).gte("created_at", since).order("created_at", { ascending: false }).limit(5000)
      let r = await q("feature, status, prompt_tokens, completion_tokens, cost_usd, created_at, model, provider")
      if (r.error) r = await q("feature, status, prompt_tokens, completion_tokens, cost_usd, created_at, model")   // before the newest SQL step
      setUsage((r.data as unknown as UsageRow[]) ?? [])
    })()
  }, [])

  const configured = (id: string) => status?.find((p) => p.id === id)?.configured
  const setRoute = (i: number, patch: Partial<Route>) => setRoutes((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const move = (i: number, d: -1 | 1) => setRoutes((rs) => { const n = [...rs]; const j = i + d; if (j < 0 || j >= n.length) return rs; [n[i], n[j]] = [n[j], n[i]]; return n })
  const addRoute = () => setRoutes((rs) => [...rs, { provider: "groq", model: "", enabled: false, tier: "free" }])

  async function test(i: number) {
    const r = routes[i]
    setTests((t) => ({ ...t, [i]: { busy: true } }))
    const { data, error } = await supabase.functions.invoke("ai", { body: { action: "provider_test", provider: r.provider, model: r.model } })
    if (error || !data) return setTests((t) => ({ ...t, [i]: { busy: false, ok: false, text: "Could not run the test. Deploy the newest AI function." } }))
    setTests((t) => ({ ...t, [i]: { busy: false, ok: !!data.ok, text: data.ok ? `Working. Replied in ${(data.ms / 1000).toFixed(1)} s.` : data.reason ?? "Failed." } }))
  }

  async function findModels(provider: string) {
    setLists((l) => ({ ...l, [provider]: { busy: true } }))
    const { data, error } = await supabase.functions.invoke("ai-models", { body: { provider, all: showAll } })
    if (error || !data) return setLists((l) => ({ ...l, [provider]: { error: "Could not reach the model finder. Deploy the ai-models function (see the setup notes)." } }))
    if (!data.ok) return setLists((l) => ({ ...l, [provider]: { error: data.reason ?? "Failed." } }))
    setLists((l) => ({ ...l, [provider]: { models: data.models as string[], total: data.total as number } }))
  }
  function suggest(i: number) {
    const r = routes[i]
    const m = suggestModel(r.provider, lists[r.provider]?.models ?? [])
    if (m) { setRoute(i, { model: m }); setTests((t) => { const n = { ...t }; delete n[i]; return n }) }
    else setTests((t) => ({ ...t, [i]: { busy: false, ok: false, text: "No clear favourite in this list. Type to search and choose one yourself." } }))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!limits) return
    setMsg(null)
    if (routes.length === 0 || routes.length > 20) return setMsg({ ok: false, text: "Keep between 1 and 20 routes." })
    if (routes.some((r) => (r.enabled && !r.model.trim()) || r.model.length > 120)) return setMsg({ ok: false, text: "Every switched-on route needs a model name. Use Find models to choose one." })
    if (!routes.some((r) => r.enabled)) return setMsg({ ok: false, text: "Switch at least one route on." })
    for (const t of ["free", "premium"] as const) for (const [f] of FEATURES) {
      const n = limits[t][f]
      if (!Number.isInteger(n) || n < 0 || n > 1000) return setMsg({ ok: false, text: "Limits must be whole numbers from 0 to 1000." })
    }
    setBusy(true)
    const clean = routes.map((r) => ({ provider: r.provider, model: r.model.trim(), enabled: r.enabled, tier: r.tier }))
    const { error } = await supabase.from("app_settings").upsert([
      { key: "ai_chain", value: { allow_paid: allowPaid, routes: clean } },
      { key: "ai_limits", value: limits },
      { key: "ai_limits_weekly", value: weeklyFreeMock === "" ? {} : { free: { mock_test: weeklyFreeMock } } },
    ], { onConflict: "key" })
    setBusy(false)
    if (!error) setChainMissing(false)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved. Changes apply to the next AI request." })
  }

  const ok = usage.filter((u) => u.status === "ok")
  const totals = ok.reduce((a, u) => ({ requests: a.requests + 1, tokens: a.tokens + (u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0), cost: a.cost + Number(u.cost_usd ?? 0) }), { requests: 0, tokens: 0, cost: 0 })
  const count = (key: (u: UsageRow) => string) => Object.entries(ok.reduce<Record<string, number>>((a, u) => { const k = key(u); a[k] = (a[k] ?? 0) + 1; return a }, {}))
  const byFeature = count((u) => u.feature)
  const byDay = count((u) => new Date(u.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }))
  const byProvider = count((u) => (u.provider ? PROVIDER_INFO[u.provider]?.label ?? u.provider : "Earlier (OpenRouter)"))

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">AI settings &amp; usage</h1>

      <Card>
        <h2 className="text-lg font-semibold">Last 7 days</h2>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[["Requests", totals.requests], ["Tokens", totals.tokens.toLocaleString("en-IN")], ["Cost (USD)", `$${totals.cost.toFixed(4)}`]].map(([l, v]) => (
            <div key={l as string} className="rounded-xl border border-line p-4"><p className="text-sm text-slate">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>
          ))}
        </div>
        {ok.length > 0 && (
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            {([["By feature", byFeature], ["By provider", byProvider], ["By day", byDay]] as const).map(([title, list]) => (
              <div key={title}><p className="mb-1 font-medium">{title}</p>{list.map(([k, n]) => <p key={k} className="flex justify-between border-b border-line py-1.5"><span>{k}</span><span>{n}</span></p>)}</div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-slate">Free tiers cost $0 but have their own daily limits. Costs shown are only what the provider reports back.</p>
      </Card>

      <form onSubmit={save} className="space-y-5">
        <Card>
          <h2 className="text-lg font-semibold">AI providers</h2>
          <p className="mt-1 text-sm text-slate">Each provider needs its key saved once in Supabase &gt; Edge Functions &gt; Secrets, using the exact secret name below. Never paste keys on this website or in chat.</p>
          {statusError && <p className="mt-3 rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">{statusError}</p>}
          <ul className="mt-3 divide-y divide-line">
            {PROVIDER_IDS.map((id) => {
              const info = PROVIDER_INFO[id]
              const has = configured(id)
              return (
                <li key={id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{info.label}</span>
                    {status && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", has ? "bg-success/10 text-success" : "bg-bg text-slate")}>{has ? "Key found" : "No key yet"}</span>}
                    <span className="text-xs text-slate">Secret name: <code className="rounded bg-bg px-1.5 py-0.5">{info.secret}</code></span>
                  </div>
                  <p className="mt-1 text-sm text-slate">Get a key: {info.getKey}. {info.note}</p>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Order students' AI requests are tried in</h2>
          <p className="mt-1 text-sm text-slate">The first switched-on route with a key answers. If it is busy or out of free requests, the next one is tried. A route that just failed is tried last for a short while.</p>
          {chainMissing && <p className="mt-3 rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">Showing your old OpenRouter models. Run the newest SQL step to enable the multi-provider list, then save here.</p>}
          <ul className="mt-4 space-y-3">
            {routes.map((r, i) => {
              const t = tests[i]
              const noKey = status && configured(r.provider) === false
              return (
                <li key={i} className={cn("rounded-xl border p-3", r.enabled ? "border-line" : "border-line bg-bg/60")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-xs font-semibold text-white">{i + 1}</span>
                    <button type="button" role="switch" aria-checked={r.enabled} aria-label={`Route ${i + 1} on`} onClick={() => setRoute(i, { enabled: !r.enabled })} className={cn("h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors", r.enabled ? "bg-success" : "bg-line")}><span className={cn("block h-6 w-6 rounded-full bg-white shadow transition-transform", r.enabled && "translate-x-5")} /></button>
                    <select aria-label="Provider" value={r.provider} onChange={(e) => setRoute(i, { provider: e.target.value })} className="h-11 rounded-xl border border-line bg-white px-3 text-[15px]">{PROVIDER_IDS.map((id) => <option key={id} value={id}>{PROVIDER_INFO[id].label}</option>)}</select>
                    <select aria-label="Free or paid" value={r.tier} onChange={(e) => setRoute(i, { tier: e.target.value as "free" | "paid" })} className="h-11 rounded-xl border border-line bg-white px-3 text-[15px]"><option value="free">Free tier</option><option value="paid">Paid</option></select>
                    {noKey && <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-[#8a6212]">No key, will be skipped</span>}
                  </div>
                  <input value={r.model} onChange={(e) => setRoute(i, { model: e.target.value })} list={`models-${r.provider}`} aria-label="Model name" placeholder={PROVIDER_INFO[r.provider]?.suggested} maxLength={120} className={`${inputClass} mt-2 font-mono text-[14px]`} />
                  {(() => {
                    const L = lists[r.provider]
                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button type="button" size="sm" variant="secondary" disabled={L?.busy} onClick={() => void findModels(r.provider)}>{L?.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}Find models</Button>
                        {L?.models && <Button type="button" size="sm" variant="secondary" onClick={() => suggest(i)}><Sparkles className="h-4 w-4" />Suggest one</Button>}
                        {L?.models && <span className="text-xs text-slate">{L.total} found. Click the box above and type to search.{L.models.length > 0 && r.model && !L.models.includes(r.model) ? " This name is not in the list." : ""}</span>}
                        {L?.error && <span role="alert" className="text-xs text-red-700">{L.error}</span>}
                      </div>
                    )
                  })()}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" variant="secondary" disabled={t?.busy} onClick={() => void test(i)}>{t?.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}Test</Button>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-violet-soft disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === routes.length - 1} aria-label="Move down" className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-violet-soft disabled:opacity-40"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setRoutes((rs) => rs.filter((_, k) => k !== i))} aria-label="Remove route" className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  {t && !t.busy && <p role="status" className={cn("mt-2 flex items-start gap-2 text-sm", t.ok ? "text-success" : "text-red-700")}>{t.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}<span>{t.text}</span></p>}
                </li>
              )
            })}
          </ul>
          {PROVIDER_IDS.map((id) => <datalist key={id} id={`models-${id}`}>{(lists[id]?.models ?? []).map((m) => <option key={m} value={m} />)}</datalist>)}
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-slate"><input type="checkbox" checked={showAll} onChange={(e) => { setShowAll(e.target.checked); setLists({}) }} className="h-5 w-5 accent-violet" />When finding models, also show audio, embedding and other non-chat models</label>
          <Button type="button" variant="secondary" className="mt-2" onClick={addRoute}><Plus className="h-4 w-4" />Add a route</Button>

          <label className="mt-5 flex min-h-11 items-center gap-2 text-[15px]"><input type="checkbox" checked={allowPaid} onChange={(e) => setAllowPaid(e.target.checked)} className="h-5 w-5 accent-violet" />Allow routes marked <strong>Paid</strong> (costs real money)</label>
          {allowPaid
            ? <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Paid routes are ON. Set a spending limit in each provider's own dashboard first.</p>
            : routes.some((r) => r.tier === "paid" && r.enabled) && <p className="mt-2 rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">Routes marked Paid are skipped while this is off.</p>}
          <p className="mt-3 text-xs text-slate">"Free tier" only stays free if you do NOT add a card or billing to that provider's account. This page cannot check that for you.</p>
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
