import { useCallback, useEffect, useState, type FormEvent } from "react"
import { BadgeCheck, BellRing, Copy, Loader2, ShieldAlert, Undo2, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { formatINR, isValidUpiId } from "@/lib/upi"
import { Button } from "@/components/ui/button"
import { Card, Chip, EmptyState, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Row = {
  id: string; user_name: string | null; user_email: string | null; plan_name: string; amount_inr: number; reference: string
  status: string; utr: string | null; created_at: string; submitted_at: string | null; decided_at: string | null; reject_reason: string | null
}
type Plan = { id: string; name: string; price_inr: number; duration_days: number }
const reasons = ["Payment not received", "Amount does not match", "UTR not found", "Payment was made to a different account", "Other"]

const ago = (iso: string | null) => {
  if (!iso) return ""
  const m = Math.max(Math.round((Date.now() - new Date(iso).getTime()) / 60000), 0)
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`
}

function Pending({ r, onDone }: { r: Row; onDone: () => void }) {
  const [checked, setChecked] = useState(false)
  const [reason, setReason] = useState(reasons[0])
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  async function act(kind: "approve" | "reject") {
    setBusy(kind); setError("")
    const { error } = kind === "approve"
      ? await supabase.rpc("admin_approve_payment", { p_id: r.id })
      : await supabase.rpc("admin_reject_payment", { p_id: r.id, p_reason: reason })
    setBusy("")
    if (error) return setError(error.message)
    onDone()
  }

  return (
    <Card className="!p-4 md:!p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{r.user_name || "(no name)"}</p>
          <p className="truncate text-sm text-slate">{r.user_email}</p>
          <p className="mt-1 text-sm text-slate">{r.plan_name} · submitted {ago(r.submitted_at)}</p>
        </div>
        <div className="text-right"><p className="text-xs text-slate">Expected amount</p><p className="text-3xl font-bold tracking-tight">{formatINR(Number(r.amount_inr))}</p></div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button onClick={async () => { await navigator.clipboard.writeText(r.utr ?? ""); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-line bg-bg px-4 text-left">
          <span><span className="block text-xs text-slate">UTR (tap to copy)</span><span className="font-mono text-lg font-semibold tracking-wider">{r.utr}</span></span>
          {copied ? <BadgeCheck className="h-5 w-5 text-success" /> : <Copy className="h-4 w-4 text-slate" />}
        </button>
        <div className="rounded-xl border border-line bg-bg px-4 py-2"><span className="block text-xs text-slate">Reference in payment note</span><span className="font-mono text-lg font-semibold">{r.reference}</span></div>
      </div>

      <label className="mt-4 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-[15px]">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-violet" />
        <span>I opened my own UPI or bank app and confirmed a <strong>credit of exactly {formatINR(Number(r.amount_inr))}</strong> with this UTR.</span>
      </label>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button size="lg" disabled={!checked || !!busy} onClick={() => void act("approve")}>{busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}Approve and activate Premium</Button>
        <div className="flex flex-1 gap-2">
          <select aria-label="Reason to reject" value={reason} onChange={(e) => setReason(e.target.value)} className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px]">{reasons.map((x) => <option key={x}>{x}</option>)}</select>
          <Button variant="secondary" size="lg" disabled={!!busy} onClick={() => void act("reject")}>{busy === "reject" ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}Reject</Button>
        </div>
      </div>
    </Card>
  )
}

export default function AdminPayments() {
  const [tab, setTab] = useState<"submitted" | "awaiting_payment" | "history">("submitted")
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [upi, setUpi] = useState("")
  const [payee, setPayee] = useState("LastMinute AI")
  const [support, setSupport] = useState("")
  const [holder, setHolder] = useState("")
  const [testing, setTesting] = useState(false)
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_payments", { p_status: tab === "history" ? null : tab })
    setError(error?.message ?? "")
    const list = ((data ?? []) as Row[]).map((r) => ({ ...r, amount_inr: Number(r.amount_inr) }))
    setRows(tab === "history" ? list.filter((r) => !["submitted", "awaiting_payment"].includes(r.status)) : list)
    setLoading(false)
  }, [tab])

  useEffect(() => { setLoading(true); void load() }, [load])
  useEffect(() => {
    const ch = supabase.channel("admin-payments-list").on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => void load()).subscribe()
    return () => { void supabase.removeChannel(ch) }
  }, [load])
  useEffect(() => {
    supabase.from("app_settings").select("value").eq("key", "payment_settings").maybeSingle().then(({ data }) => {
      if (data) { setUpi(data.value.upi_id ?? ""); setPayee(data.value.payee_name ?? ""); setSupport(data.value.support_contact ?? ""); setHolder(data.value.account_holder_name ?? "") }
    })
    supabase.from("plans").select("id, name, price_inr, duration_days").order("sort_order").then(({ data }) => setPlans(((data ?? []) as Plan[]).map((p) => ({ ...p, price_inr: Number(p.price_inr) }))))
  }, [])

  async function saveSettings(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!isValidUpiId(upi)) return setMsg({ ok: false, text: "Enter a valid UPI ID, like name@bank." })
    if (!payee.trim()) return setMsg({ ok: false, text: "Enter the name shown to students." })
    for (const p of plans) if (!(p.price_inr > 0) || !Number.isInteger(p.duration_days) || p.duration_days < 1) return setMsg({ ok: false, text: "Prices must be above 0 and days at least 1." })
    setSaving(true)
    const a = await supabase.from("app_settings").upsert({ key: "payment_settings", value: { upi_id: upi.trim(), payee_name: payee.trim(), account_holder_name: holder.trim(), support_contact: support.trim() } }, { onConflict: "key" })
    const b = await Promise.all(plans.map((p) => supabase.from("plans").update({ price_inr: p.price_inr, duration_days: p.duration_days }).eq("id", p.id)))
    setSaving(false)
    const err = a.error ?? b.find((x) => x.error)?.error
    setMsg(err ? { ok: false, text: err.message } : { ok: true, text: "Saved. New payments will use these details." })
  }

  async function testAlert() {
    setTesting(true); setTestMsg(null)
    const { data, error } = await supabase.functions.invoke("payments", { body: { action: "test_alert" } })
    setTesting(false)
    if (error) return setTestMsg({ ok: false, text: "Could not reach the payments function. Check it is deployed with the exact name payments." })
    const d = data as { sent?: boolean; reason?: string }
    if (d.sent) return setTestMsg({ ok: true, text: "Sent! Check Telegram. If it arrived, alerts are set up correctly." })
    const reason = d.reason ?? ""
    const hint = reason === "missing_secrets" ? "A secret is missing. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Supabase > Edge Functions > Secrets (names must match exactly)."
      : reason.includes("can't initiate") ? "Open your bot in Telegram and press Start, then try again."
      : reason.includes("send messages to the bot") ? "TELEGRAM_CHAT_ID is the BOT's number. It must be YOUR personal number: open @userinfobot in Telegram, press Start, and copy the Id it shows. Do not use the digits from the bot token."
      : reason.includes("chat not found") ? "TELEGRAM_CHAT_ID is wrong. Get your number from @userinfobot and press Start on your bot."
      : reason.includes("Unauthorized") || reason.includes("404") ? "TELEGRAM_BOT_TOKEN is wrong. Copy it again from @BotFather."
      : `Telegram said: ${reason}`
    setTestMsg({ ok: false, text: hint })
  }

  async function revoke(r: Row) {
    if (!confirm(`Revoke ${r.plan_name} for ${r.user_name || r.user_email}? Their Premium from this payment will end immediately.`)) return
    const { error } = await supabase.rpc("admin_revoke_payment", { p_id: r.id })
    if (error) setError(error.message)
    void load()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Payments</h1>

      <Card>
        <h2 className="text-lg font-semibold">Where students pay</h2>
        {!upi && <p className="mt-2 flex items-start gap-2 rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />Students cannot buy until you add your UPI ID here.</p>}
        <form onSubmit={saveSettings} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="upi" className="mb-1.5 block text-sm font-medium">Your UPI ID</label><input id="upi" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" autoCapitalize="none" className={inputClass} /></div>
            <div><label htmlFor="pn" className="mb-1.5 block text-sm font-medium">Name shown to students</label><input id="pn" value={payee} onChange={(e) => setPayee(e.target.value)} className={inputClass} /></div>
            <div><label htmlFor="ah" className="mb-1.5 block text-sm font-medium">Name students will see in their UPI app</label><input id="ah" value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="Your bank account holder name" className={inputClass} /></div>
            <div><label htmlFor="sp" className="mb-1.5 block text-sm font-medium">Support contact</label><input id="sp" value={support} onChange={(e) => setSupport(e.target.value)} placeholder="email or WhatsApp number" className={inputClass} /></div>
          </div>
          {plans.length > 0 && (
            <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-[15px]">
              <thead><tr className="text-sm text-slate"><th className="py-2 font-medium">Plan</th><th className="py-2 font-medium">Price (₹)</th><th className="py-2 font-medium">Days of Premium</th></tr></thead>
              <tbody>{plans.map((p, i) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-2 pr-3">{p.name}</td>
                  <td className="py-2 pr-3"><input type="number" min={1} step="0.01" aria-label={`${p.name} price`} value={p.price_inr} onChange={(e) => setPlans(plans.map((x, k) => k === i ? { ...x, price_inr: Number(e.target.value) } : x))} className="h-11 w-28 rounded-xl border border-line px-3" /></td>
                  <td className="py-2 pr-3"><input type="number" min={1} aria-label={`${p.name} days`} value={p.duration_days} onChange={(e) => setPlans(plans.map((x, k) => k === i ? { ...x, duration_days: Number(e.target.value) } : x))} className="h-11 w-28 rounded-xl border border-line px-3" /></td>
                </tr>))}</tbody>
            </table></div>
          )}
          {msg && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}
          <Button type="submit" disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
        </form>
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm text-slate">Phone alerts: send a test message to your Telegram to check the setup.</p>
          <Button variant="secondary" className="mt-3" onClick={() => void testAlert()} disabled={testing}>{testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}Send test alert</Button>
          {testMsg && <p role="status" className={`mt-3 rounded-xl border px-4 py-3 text-sm ${testMsg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{testMsg.text}</p>}
        </div>
      </Card>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        <Chip active={tab === "submitted"} onClick={() => setTab("submitted")}>To verify</Chip>
        <Chip active={tab === "awaiting_payment"} onClick={() => setTab("awaiting_payment")}>Waiting for payment</Chip>
        <Chip active={tab === "history"} onClick={() => setTab("history")}>History</Chip>
      </div>

      {tab === "submitted" && (
        <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate"><strong className="text-ink">Before approving:</strong> open your own UPI or bank app and find a credit of the exact amount with the same UTR. Never approve from a student's screenshot or message alone.</p>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {loading ? <div className="grid h-32 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-violet" /></div> : rows.length === 0 ? (
        <EmptyState icon={BadgeCheck} title={tab === "submitted" ? "Nothing to verify" : "Nothing here"} text={tab === "submitted" ? "New payments appear here instantly, with a sound." : "No payments in this list."} />
      ) : tab === "submitted" ? (
        <div className="space-y-4">{rows.map((r) => <Pending key={r.id} r={r} onDone={() => void load()} />)}</div>
      ) : (
        <Card className="!p-0"><ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.user_name || r.user_email} · {r.plan_name} · {formatINR(r.amount_inr)}</p>
                <p className="truncate text-sm text-slate">{r.utr ? `UTR ${r.utr} · ` : ""}{r.reference} · {ago(r.decided_at ?? r.created_at)}{r.reject_reason ? ` · ${r.reject_reason}` : ""}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium capitalize", r.status === "approved" ? "bg-success/10 text-success" : r.status === "awaiting_payment" ? "bg-bg text-slate" : "bg-red-50 text-red-700")}>{r.status.replace("_", " ")}</span>
              {r.status === "approved" && <Button size="sm" variant="secondary" onClick={() => void revoke(r)}><Undo2 className="h-4 w-4" />Revoke</Button>}
            </li>
          ))}
        </ul></Card>
      )}
    </div>
  )
}
