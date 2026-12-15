Deno.env.set("SUPABASE_URL", "http://mock.local"); Deno.env.set("SUPABASE_ANON_KEY", "anon"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service")
let handler!: (r: Request) => Promise<Response>
// @ts-ignore capture handler
Deno.serve = (h: any) => { handler = h; return {} as any }
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } })
const pay: any = { id: "p1", user_id: "u1", status: "submitted", notified_at: null, plan_name: "Premium Monthly", amount_inr: "99.00", utr: "432187650912", reference: "LM7K3Q9X" }
let telegram: any[] = []; let telegramStatus = 200; let roleIsAdmin = false
globalThis.fetch = async (input: any, init?: any) => {
  const req = new Request(input, init); const u = new URL(req.url)
  if (u.host === "api.telegram.org") { telegram.push({ path: u.pathname, body: await req.json() }); return telegramStatus === 200 ? J({ ok: true }) : J({ ok: false, description: "Forbidden: bot can't initiate conversation with a user" }, telegramStatus) }
  if (u.pathname === "/auth/v1/user") return req.headers.get("authorization") === "Bearer good" ? J({ id: "u1", aud: "authenticated" }) : J({}, 401)
  const t = u.pathname.replace("/rest/v1/", "")
  if (t === "user_roles") return roleIsAdmin ? J({ role: "admin" }) : J({ code: "PGRST116" }, 406)
  if (t === "payments" && req.method === "PATCH") {
    const b = await req.json()
    if (b.notified_at === null) { pay.notified_at = null; return new Response(null, { status: 204 }) }
    const id = u.searchParams.get("id")?.replace("eq.", ""), uid = u.searchParams.get("user_id")?.replace("eq.", "")
    if (id === pay.id && uid === pay.user_id && pay.status === "submitted" && pay.notified_at === null) { pay.notified_at = "now"; return J(pay) }
    return J({ code: "PGRST116" }, 406)
  }
  if (t === "profiles") return J({ full_name: "Aarav Kumar" })
  return J({ error: "unmocked " + t }, 500)
}
await import("file:///home/claude/lastminute-ai/supabase/functions/payments/index.ts")
const call = (body: unknown, token = "good") => handler(new Request("http://f/payments", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) }))
let fails = 0; const ok = (c: boolean, m: string) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++ }

let r = await call({ action: "notify_submitted", paymentId: "p1" }, "bad"); ok(r.status === 401, "no login -> 401")
r = await call({ action: "approve", paymentId: "p1" }); ok(r.status === 400, "any action other than notify is refused (there is no approve here)")
Deno.env.delete("TELEGRAM_BOT_TOKEN"); Deno.env.delete("TELEGRAM_CHAT_ID")
let j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === false && telegram.length === 0, "Telegram not configured: quietly does nothing")
pay.notified_at = null
Deno.env.set("TELEGRAM_BOT_TOKEN", "123:ABC"); Deno.env.set("TELEGRAM_CHAT_ID", "999")
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json()
ok(j.sent === true && telegram.length === 1 && telegram[0].path === "/bot123:ABC/sendMessage" && telegram[0].body.chat_id === "999", "sends one Telegram message to the owner")
const msg = telegram[0].body.text
ok(msg.includes("₹99") && msg.includes("432187650912") && msg.includes("LM7K3Q9X") && msg.includes("Aarav Kumar"), "message has amount, UTR, reference and name")
ok(!msg.includes("@"), "message contains no email address")
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === false && telegram.length === 1, "a second call sends nothing (one alert per payment)")
pay.notified_at = null; pay.user_id = "someone-else"
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === false && telegram.length === 1, "cannot trigger an alert for another student's payment")
pay.user_id = "u1"; pay.status = "awaiting_payment"
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === false && telegram.length === 1, "no alert until the UTR is actually submitted")
pay.status = "submitted"; telegramStatus = 500
r = await call({ action: "notify_submitted", paymentId: "p1" }); j = await r.json(); ok(r.status === 200 && j.sent === false, "Telegram outage does not break the student's payment")
// --- admin test alert + retry after a failed alert ---
console.log("-- test alert and retry")
telegramStatus = 200; telegram = []
r = await call({ action: "test_alert" }); ok(r.status === 403 && telegram.length === 0, "a student cannot send a test alert")
roleIsAdmin = true
j = await (await call({ action: "test_alert" })).json(); ok(j.sent === true && telegram.length === 1 && telegram[0].body.text.includes("Test alert"), "admin test alert is delivered")
Deno.env.delete("TELEGRAM_CHAT_ID")
j = await (await call({ action: "test_alert" })).json(); ok(j.sent === false && j.reason === "missing_secrets", "admin is told when a secret is missing")
Deno.env.set("TELEGRAM_CHAT_ID", "999"); telegramStatus = 403
j = await (await call({ action: "test_alert" })).json(); ok(j.sent === false && j.reason.includes("can't initiate"), "admin sees Telegram's own error (bot not started)")
roleIsAdmin = false
// notify fails while Telegram is broken, then works once it is fixed (claim is released)
pay.status = "submitted"; pay.notified_at = null; pay.user_id = "u1"; telegram = []
telegramStatus = 403
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === false && pay.notified_at === null && !JSON.stringify(j).includes("initiate"), "failed alert releases the claim and hides the reason from students")
telegramStatus = 200; telegram = []
j = await (await call({ action: "notify_submitted", paymentId: "p1" })).json(); ok(j.sent === true && telegram.length === 1, "after fixing Telegram, the same payment alerts you")
console.log(fails === 0 ? "\nALL PASSED" : `\n${fails} FAILED`); Deno.exit(fails ? 1 : 0)
