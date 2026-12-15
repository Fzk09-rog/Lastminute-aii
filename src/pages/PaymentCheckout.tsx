import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useParams } from "react-router-dom"
import QRCode from "qrcode"
import { ArrowLeft, BadgeCheck, Check, Clock, Copy, Loader2, ShieldCheck, Smartphone, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { buildUpiLink, formatINR } from "@/lib/upi"
import { Button, LinkButton } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Payment = {
  id: string; status: "awaiting_payment" | "submitted" | "approved" | "rejected" | "cancelled" | "revoked"
  plan_name: string; amount_inr: number; reference: string; utr: string | null; submitted_at: string | null; reject_reason: string | null
}
type Info = { upi_id: string; payee_name: string; account_holder_name?: string; support_contact: string }

const VERIFY_SECONDS = 300   // the 5-minute tracker
const fmt = (s: number) => `${Math.floor(Math.max(s, 0) / 60)}:${String(Math.max(s, 0) % 60).padStart(2, "0")}`

export default function PaymentCheckout() {
  const { paymentId = "" } = useParams()
  const { user, refresh } = useAuth()
  const [pay, setPay] = useState<Payment | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading")
  const [utr, setUtr] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [clickedPay, setClickedPay] = useState(false)
  const [backBanner, setBackBanner] = useState(false)
  const [qr, setQr] = useState("")
  const [copied, setCopied] = useState("")
  const [validUntil, setValidUntil] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const utrRef = useRef<HTMLInputElement>(null)
  const refreshedFor = useRef("")
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  const load = useCallback(async () => {
    const { data } = await supabase.from("payments").select("id, status, plan_name, amount_inr, reference, utr, submitted_at, reject_reason").eq("id", paymentId).maybeSingle()
    if (!data) return setState("missing")
    setPay({ ...(data as Payment), amount_inr: Number(data.amount_inr) })
    setState("ready")
  }, [paymentId])

  useEffect(() => {
    if (!user) return
    void load()
    supabase.rpc("get_payment_info").then(({ data }) => setInfo(data as Info))
    // live updates the moment the admin approves or rejects
    const channel = supabase.channel(`pay-${paymentId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "payments", filter: `id=eq.${paymentId}` }, () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [user, paymentId, load])

  // fallback in case realtime is blocked: check every 8 seconds while waiting
  useEffect(() => {
    if (pay?.status !== "submitted") return
    const t = setInterval(() => void load(), 8000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(t); clearInterval(tick) }
  }, [pay?.status, load])

  // when approved: switch Premium on in the app, and show the end date
  useEffect(() => {
    if (pay?.status !== "approved" || refreshedFor.current === pay.id || !user) return
    refreshedFor.current = pay.id
    void refresh()
    supabase.from("subscriptions").select("current_period_end").eq("user_id", user.id).eq("status", "active").order("current_period_end", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setValidUntil(data?.current_period_end ?? null))
  }, [pay, user, refresh])

  // "redirect back": when the student returns from the UPI app, ask for the UTR
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible" && clickedPay) {
        setBackBanner(true)
        setTimeout(() => utrRef.current?.focus(), 150)
      }
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [clickedPay])

  const link = pay && info?.upi_id ? buildUpiLink({ upiId: info.upi_id, name: info.payee_name, amount: pay.amount_inr, reference: pay.reference }) : ""
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { margin: 1, width: 220 }).then(setQr).catch(() => setQr(""))
  }, [link])

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 1500) } catch { /* ignore */ }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!pay) return
    setBusy(true); setError("")
    const { error } = await supabase.rpc("submit_payment_proof", { p_id: pay.id, p_utr: utr })
    setBusy(false)
    if (error) return setError(error.message)
    await load()
    void supabase.functions.invoke("payments", { body: { action: "notify_submitted", paymentId: pay.id } })   // alert the admin (best effort)
  }

  async function cancel() {
    if (!pay) return
    await supabase.rpc("cancel_payment_request", { p_id: pay.id })
    await load()
  }

  if (state === "loading") return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-violet" /></div>
  if (state === "missing" || !pay) return <div className="mx-auto max-w-sm py-16 text-center"><p className="text-xl font-bold">Payment not found</p><LinkButton to="/app/subscription" className="mt-5">Back to subscription</LinkButton></div>

  const support = info?.support_contact

  // ---------- Approved ----------
  if (pay.status === "approved")
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <Card className="py-10">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success/10 text-success"><BadgeCheck className="h-9 w-9" /></span>
          <h1 className="mt-4 text-2xl font-bold">Premium is active</h1>
          <p className="mt-2 text-slate">Thank you! Your {pay.plan_name} payment is verified.{validUntil ? ` Valid until ${new Date(validUntil).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.` : ""}</p>
          <LinkButton to="/app/ai" size="lg" className="mt-6">Start using Premium</LinkButton>
        </Card>
      </div>
    )

  // ---------- Rejected / cancelled / revoked ----------
  if (pay.status === "rejected" || pay.status === "cancelled" || pay.status === "revoked")
    return (
      <div className="mx-auto max-w-md space-y-4">
        <Card className="py-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600"><XCircle className="h-8 w-8" /></span>
          <h1 className="mt-4 text-xl font-bold">{pay.status === "rejected" ? "We could not verify this payment" : pay.status === "revoked" ? "This payment was reversed" : "This payment was cancelled"}</h1>
          {pay.reject_reason && <p className="mt-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{pay.reject_reason}</p>}
          <p className="mt-3 text-sm text-slate">If you did pay, contact support with your UTR{pay.utr ? ` (${pay.utr})` : ""} and reference {pay.reference}.{support ? ` Support: ${support}` : ""}</p>
          <LinkButton to="/app/subscription" className="mt-5">Back to subscription</LinkButton>
        </Card>
      </div>
    )

  // ---------- Submitted: waiting for the admin, with the 5-minute tracker ----------
  if (pay.status === "submitted") {
    const elapsed = pay.submitted_at ? Math.floor((now - new Date(pay.submitted_at).getTime()) / 1000) : 0
    const left = VERIFY_SECONDS - elapsed
    const pct = Math.min(Math.max((elapsed / VERIFY_SECONDS) * 100, 0), 100)
    return (
      <div className="mx-auto max-w-md space-y-4">
        <Card className="py-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-violet-soft text-violet"><Clock className="h-7 w-7" /></span>
          <h1 className="mt-4 text-xl font-bold">{left > 0 ? "Verifying your payment" : "Still verifying"}</h1>
          {left > 0 ? (
            <>
              <p className="mt-3 text-4xl font-bold tabular-nums tracking-tight text-violet" role="timer" aria-label="Estimated time left">{fmt(left)}</p>
              <div className="mx-auto mt-4 h-2 w-full max-w-xs rounded-full bg-bg"><div className="h-2 rounded-full bg-violet transition-all" style={{ width: `${pct}%` }} /></div>
              <p className="mt-3 text-sm text-slate">We usually confirm within 5 minutes. Keep this page open, or come back later.</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate">This is taking a little longer than usual. You can close this page. Premium turns on automatically as soon as we confirm your payment.{support ? ` Need help? ${support}` : ""}</p>
          )}
          <dl className="mx-auto mt-5 max-w-xs space-y-1.5 rounded-xl bg-bg px-4 py-3 text-left text-sm">
            <div className="flex justify-between"><dt className="text-slate">Plan</dt><dd className="font-medium">{pay.plan_name}</dd></div>
            <div className="flex justify-between"><dt className="text-slate">Amount</dt><dd className="font-medium">{formatINR(pay.amount_inr)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate">UTR</dt><dd className="font-mono font-medium">{pay.utr}</dd></div>
            <div className="flex justify-between"><dt className="text-slate">Reference</dt><dd className="font-mono font-medium">{pay.reference}</dd></div>
          </dl>
          <Link to="/app" className="mt-5 inline-block text-sm font-medium text-violet">Back to dashboard</Link>
        </Card>
      </div>
    )
  }

  // ---------- Awaiting payment ----------
  const notReady = !info?.upi_id
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link to="/app/subscription" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate hover:text-ink"><ArrowLeft className="h-4 w-4" />Subscription</Link>
      <Card>
        <p className="text-sm text-slate">{pay.plan_name}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{formatINR(pay.amount_inr)}</p>
        <p className="mt-1 text-sm text-slate">Pay exactly this amount. Reference: <span className="font-mono font-medium text-ink">{pay.reference}</span></p>

        {notReady ? <p className="mt-4 rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">Payments are not available right now. Please contact support.</p> : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-line p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-violet text-xs text-white">1</span>Pay with your UPI app</p>
              <a href={link} onClick={() => setClickedPay(true)} className={cn("mt-3 flex h-12 items-center justify-center gap-2 rounded-xl font-semibold text-white", isMobile ? "bg-violet hover:bg-[#5f46d4]" : "bg-navy hover:bg-navy-2")}>
                <Smartphone className="h-5 w-5" />Pay {formatINR(pay.amount_inr)} with UPI app
              </a>
              {!isMobile && <p className="mt-2 text-xs text-slate">On a laptop, scan the QR code below with your phone instead.</p>}
              <div className={cn("mt-4 flex flex-col items-center gap-3 sm:flex-row sm:items-start", isMobile && "")}>
                {qr && <img src={qr} alt="UPI QR code" width={160} height={160} className="rounded-xl border border-line" />}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-slate">Or pay manually to this UPI ID:</p>
                  <button onClick={() => void copy(info!.upi_id, "upi")} className="mt-1 inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-line bg-bg px-3 font-mono text-[15px]"><span className="truncate">{info!.upi_id}</span>{copied === "upi" ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}</button>
                  <p className="mt-2 text-xs text-slate">{info!.account_holder_name ? <>Your UPI app will show the receiver as <strong className="text-ink">{info!.account_holder_name}</strong>. </> : <>Your UPI app will show the bank account holder's name, which may differ from "{info!.payee_name}". </>}This is normal for UPI. Add <span className="font-mono">{pay.reference}</span> in the payment note if you can.</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate">If your app refuses the link, pay by scanning the QR or using the UPI ID above.</p>
            </div>

            <form onSubmit={submit} className="rounded-xl border border-line p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-violet text-xs text-white">2</span>Enter the UTR from your payment</p>
              {backBanner && <p className="mt-3 rounded-xl bg-violet-soft px-4 py-3 text-sm">Welcome back! Did the payment go through? Enter the 12-digit UTR (also called UPI reference or transaction ID) shown in your app.</p>}
              <input ref={utrRef} value={utr} onChange={(e) => setUtr(e.target.value.replace(/[^\d ]/g, ""))} inputMode="numeric" maxLength={14} placeholder="12-digit UTR, e.g. 432187650912" aria-label="UTR" className={cn(inputClass, "mt-3 font-mono tracking-wider")} />
              {error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <Button type="submit" size="lg" className="mt-3 w-full" disabled={busy || utr.replace(/\s/g, "").length !== 12}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}I have paid. Verify my payment
              </Button>
              <p className="mt-2 text-xs text-slate">Only submit after your money has left your account. A wrong or fake UTR will be rejected.</p>
            </form>
            <button onClick={() => void cancel()} className="text-sm font-medium text-slate hover:text-ink">Cancel this payment</button>
          </div>
        )}
      </Card>
    </div>
  )
}
