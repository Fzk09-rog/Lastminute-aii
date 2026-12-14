// LastMinute AI: payment alerts (Supabase Edge Function named "payments").
// When a student submits their UTR, this sends YOU a Telegram message (optional).
// It can NOT approve anything. Approving is only possible from the admin screen, by a logged-in admin.
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } })

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  const url = Deno.env.get("SUPABASE_URL")!
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } })
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    auth: { persistSession: false },
  })

  try {
    const { data } = await userClient.auth.getUser()
    const user = data?.user
    if (!user) return json({ error: "Please log in again." }, 401)

    const body = await req.json().catch(() => ({}))
    if (body.action !== "notify_submitted" || typeof body.paymentId !== "string") return json({ error: "Unknown action." }, 400)

    // Only the owner of a SUBMITTED payment can trigger an alert, and only once per payment.
    const claimed = await admin.from("payments")
      .update({ notified_at: new Date().toISOString() })
      .eq("id", body.paymentId).eq("user_id", user.id).eq("status", "submitted").is("notified_at", null)
      .select("plan_name, amount_inr, utr, reference")
      .maybeSingle()
    if (!claimed.data) return json({ sent: false })

    const token = Deno.env.get("TELEGRAM_BOT_TOKEN")
    const chat = Deno.env.get("TELEGRAM_CHAT_ID")
    if (!token || !chat) return json({ sent: false, reason: "Telegram is not configured" })

    const profile = await admin.from("profiles").select("full_name").eq("id", user.id).maybeSingle()
    const site = Deno.env.get("SITE_URL") ?? req.headers.get("origin") ?? ""
    const p = claimed.data
    const text =
      `💰 New payment to verify\n` +
      `${p.plan_name}: ₹${Number(p.amount_inr).toFixed(0)}\n` +
      `Student: ${profile.data?.full_name || "(no name)"}\n` +
      `UTR: ${p.utr}\n` +
      `Ref: ${p.reference}\n\n` +
      `Check the money in your UPI/bank app, then approve in Admin > Payments.` +
      (site ? `\n${site}/admin/payments` : "")

    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!res.ok) console.error("Telegram error", res.status, (await res.text()).slice(0, 200))
      return json({ sent: res.ok })
    } catch (e) {
      console.error("Telegram call failed", e instanceof Error ? e.name : "error")
      return json({ sent: false })
    }
  } catch (e) {
    console.error("payments function error", e instanceof Error ? e.message : e)
    return json({ error: "Something went wrong." }, 500)
  }
})
