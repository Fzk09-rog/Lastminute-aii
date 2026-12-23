// LastMinute AI: model finder (Supabase Edge Function named "ai-models").
// Admin-only. Asks an AI provider which models it currently offers, using the key saved as a Supabase secret.
// It never returns a key. Keep the provider list in step with the "ai" function.
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } })

const PROVIDERS: Record<string, { label: string; models: string; keyEnv: string }> = {
  openrouter: { label: "OpenRouter", models: "https://openrouter.ai/api/v1/models", keyEnv: "OPENROUTER_API_KEY" },
  groq: { label: "Groq", models: "https://api.groq.com/openai/v1/models", keyEnv: "GROQ_API_KEY" },
  nvidia: { label: "NVIDIA NIM", models: "https://integrate.api.nvidia.com/v1/models", keyEnv: "NVIDIA_API_KEY" },
  gemini: { label: "Google Gemini", models: "https://generativelanguage.googleapis.com/v1beta/openai/models", keyEnv: "GEMINI_API_KEY" },
  cerebras: { label: "Cerebras", models: "https://api.cerebras.ai/v1/models", keyEnv: "CEREBRAS_API_KEY" },
  mistral: { label: "Mistral", models: "https://api.mistral.ai/v1/models", keyEnv: "MISTRAL_API_KEY" },
}

// Models that are not for chat (speech, embeddings, images, safety filters...) are hidden unless the admin asks for everything.
const NOT_CHAT = /embed|whisper|tts|speech|transcri|guard|moderat|rerank|safety|diffusion|flux|image|imagen|veo|audio|asr|ocr|reward|parakeet|canary|riva|translate|aqa|live|vision-only/i

export function listModels(provider: string, payload: unknown, all: boolean): { models: string[]; total: number } {
  const rows = ((payload as { data?: unknown[]; models?: unknown[] })?.data ?? (payload as { models?: unknown[] })?.models ?? []) as Record<string, unknown>[]
  let ids: string[] = []
  for (const r of rows) {
    let id = typeof r?.id === "string" ? r.id : typeof r?.name === "string" ? String(r.name) : ""
    if (!id) continue
    if (provider === "gemini") id = id.replace(/^models\//, "")
    const caps = r.capabilities as { completion_chat?: boolean } | undefined
    if (!all && caps && caps.completion_chat === false) continue            // Mistral tells us which models can chat
    if (provider === "openrouter" && !all) {
      const p = r.pricing as { prompt?: string; completion?: string } | undefined
      const free = id.endsWith(":free") || (p?.prompt === "0" && p?.completion === "0")
      if (!free) continue                                                   // the app only uses free OpenRouter models
    }
    if (!all && NOT_CHAT.test(id)) continue
    ids.push(id)
  }
  if (provider === "openrouter" && !ids.includes("openrouter/free")) ids.push("openrouter/free")
  ids = [...new Set(ids)].sort((a, b) => a.localeCompare(b))
  return { models: ids.slice(0, 500), total: ids.length }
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
    const role = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
    if (!role.data) return json({ error: "Only admins can do this." }, 403)

    const body = await req.json().catch(() => ({}))
    const prov = PROVIDERS[String(body.provider)]
    if (!prov) return json({ error: "Unknown provider." }, 400)
    const key = Deno.env.get(prov.keyEnv)
    if (!key) return json({ ok: false, reason: `No key saved. Add the secret ${prov.keyEnv} in Supabase > Edge Functions > Secrets.` })

    try {
      const res = await fetch(prov.models, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000) })
      if (!res.ok) {
        const t = await res.text()
        let msg = t.slice(0, 160)
        try { const j = JSON.parse(t); msg = String(j?.error?.message ?? j?.message ?? j?.detail ?? msg).slice(0, 160) } catch { /* keep raw */ }
        return json({ ok: false, reason: `HTTP ${res.status}: ${msg}` })
      }
      const out = listModels(String(body.provider), await res.json(), body.all === true)
      return json({ ok: true, ...out })
    } catch (e) {
      return json({ ok: false, reason: e instanceof Error && e.name === "TimeoutError" ? "The provider did not answer within 20 seconds." : "Could not reach the provider." })
    }
  } catch (e) {
    console.error("ai-models error", e instanceof Error ? e.message : e)
    return json({ error: "Something went wrong." }, 500)
  }
})
