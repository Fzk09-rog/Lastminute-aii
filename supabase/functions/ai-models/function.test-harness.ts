Deno.env.set("SUPABASE_URL", "http://mock.local"); Deno.env.set("SUPABASE_ANON_KEY", "anon"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service")
Deno.env.set("GROQ_API_KEY", "gk-secret"); Deno.env.set("OPENROUTER_API_KEY", "sk-secret"); Deno.env.set("GEMINI_API_KEY", "gm-secret"); Deno.env.set("MISTRAL_API_KEY", "mi-secret")
let handler!: (r: Request) => Promise<Response>
// @ts-ignore capture handler
Deno.serve = (h: any) => { handler = h; return {} as any }
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } })
let isAdmin = true; const calls: any[] = []; let upstream: () => Response = () => J({ data: [] })
globalThis.fetch = async (input: any, init?: any) => {
  const req = new Request(input, init); const u = new URL(req.url)
  if (u.pathname === "/auth/v1/user") return req.headers.get("authorization") === "Bearer good" ? J({ id: "u1", aud: "authenticated" }) : J({}, 401)
  if (u.pathname.endsWith("/user_roles")) return isAdmin ? J({ role: "admin" }) : J({ code: "PGRST116" }, 406)
  calls.push({ url: req.url, auth: req.headers.get("authorization") }); return upstream()
}
await import("file:///home/claude/lastminute-ai/supabase/functions/ai-models/index.ts")
const call = (body: unknown, token = "good") => handler(new Request("http://f/m", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) }))
let fails = 0; const ok = (c: boolean, m: string) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++ }

let r = await call({ provider: "groq" }, "bad"); ok(r.status === 401, "no login -> 401")
isAdmin = false; r = await call({ provider: "groq" }); ok(r.status === 403 && calls.length === 0, "a student is refused and no provider is contacted")
isAdmin = true
r = await call({ provider: "nope" }); ok(r.status === 400, "unknown provider rejected")
let j = await (await call({ provider: "cerebras" })).json(); ok(j.ok === false && j.reason.includes("CEREBRAS_API_KEY") && calls.length === 0, "missing key: tells you the exact secret name, no provider call")

upstream = () => J({ data: [{ id: "llama-3.1-8b-instant" }, { id: "whisper-large-v3" }, { id: "openai/gpt-oss-120b" }, { id: "meta-llama/llama-guard-4-12b" }, { id: "playai-tts" }, { id: "qwen/qwen3-32b" }] })
j = await (await call({ provider: "groq" })).json()
ok(j.ok && j.models.join(",") === "llama-3.1-8b-instant,openai/gpt-oss-120b,qwen/qwen3-32b", "Groq: speech, TTS and safety models hidden; list sorted")
ok(calls.at(-1).url === "https://api.groq.com/openai/v1/models" && calls.at(-1).auth === "Bearer gk-secret", "asks the right address with the saved key")
j = await (await call({ provider: "groq", all: true })).json(); ok(j.models.length === 6, "'show everything' returns all 6")
ok(!JSON.stringify(j).includes("gk-secret"), "the key is never in the response")

upstream = () => J({ data: [{ id: "models/gemini-2.5-flash" }, { id: "models/gemini-embedding-001" }, { id: "models/gemini-2.5-pro" }, { id: "models/imagen-4" }] })
j = await (await call({ provider: "gemini" })).json(); ok(j.models.join(",") === "gemini-2.5-flash,gemini-2.5-pro", "Gemini: 'models/' prefix removed, embedding and image models hidden")

upstream = () => J({ data: [{ id: "vendor/paid-model", pricing: { prompt: "0.000001", completion: "0.000002" } }, { id: "vendor/x:free", pricing: { prompt: "0", completion: "0" } }, { id: "other/zero", pricing: { prompt: "0", completion: "0" } }] })
j = await (await call({ provider: "openrouter" })).json(); ok(j.models.join(",") === "openrouter/free,other/zero,vendor/x:free" && !j.models.includes("vendor/paid-model"), "OpenRouter: only free models, plus openrouter/free")

upstream = () => J({ data: [{ id: "mistral-small-latest", capabilities: { completion_chat: true } }, { id: "mistral-embed", capabilities: { completion_chat: false } }, { id: "codestral-latest", capabilities: { completion_chat: true } }] })
j = await (await call({ provider: "mistral" })).json(); ok(j.models.join(",") === "codestral-latest,mistral-small-latest", "Mistral: models that cannot chat are hidden")

upstream = () => J({ error: { message: "Invalid API Key" } }, 401)
j = await (await call({ provider: "groq" })).json(); ok(j.ok === false && j.reason === "HTTP 401: Invalid API Key", "provider rejection is shown in plain words")
upstream = () => J({ data: Array.from({ length: 800 }, (_, i) => ({ id: `m-${String(i).padStart(4, "0")}` })) })
j = await (await call({ provider: "groq" })).json(); ok(j.models.length === 500 && j.total === 800, "very long lists are capped at 500 (total still reported)")
console.log(fails === 0 ? "\nALL PASSED" : `\n${fails} FAILED`); Deno.exit(fails ? 1 : 0)
