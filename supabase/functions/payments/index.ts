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

async function sendTelegram(text: string): Promise<{ sent: boolean; reason?: string }> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN")
  const chat = Deno.env.get("TELEGRAM_CHAT_ID")
  if (!token || !chat) {
    console.error("Telegram secrets missing. TELEGRAM_BOT_TOKEN set:", !!token, "| TELEGRAM_CHAT_ID set:", !!chat)
    return { sent: false, reason: "missing_secrets" }
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10_000),
    })
    if (res.ok) return { sent: true }
    const detail = await res.json().catch(() => ({}))
    const reason = `telegram_${res.status}: ${String(detail?.description ?? "unknown error").slice(0, 150)}`
    console.error("Telegram error", reason)
    return { sent: false, reason }
  } catch (e) {
    console.error("Telegram call failed", e instanceof Error ? e.name : "error")
    return { sent: false, reason: "network_error" }
  }
}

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

    // Admin-only: lets you check your Telegram setup without needing a real payment.
    if (body.action === "test_alert") {
      const role = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
      if (!role.data) return json({ error: "Only admins can send a test alert." }, 403)
      return json(await sendTelegram("✅ Test alert from LastMinute AI. If you can read this, new-payment alerts will reach you."))
    }

    if (body.action !== "notify_submitted" || typeof body.paymentId !== "string") return json({ error: "Unknown action." }, 400)

    // Only the owner of a SUBMITTED payment can trigger an alert, and only once per payment.
    const claimed = await admin.from("payments")
      .update({ notified_at: new Date().toISOString() })
      .eq("id", body.paymentId).eq("user_id", user.id).eq("status", "submitted").is("notified_at", null)
      .select("plan_name, amount_inr, utr, reference")
      .maybeSingle()
    if (!claimed.data) return json({ sent: false })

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

    const result = await sendTelegram(text)
    // If the alert could not be sent, release the claim so a later attempt can still alert you.
    if (!result.sent) await admin.from("payments").update({ notified_at: null }).eq("id", body.paymentId)
    return json({ sent: result.sent })   // students never see the reason
  } catch (e) {
    console.error("payments function error", e instanceof Error ? e.message : e)
    return json({ error: "Something went wrong." }, 500)
  }
})
