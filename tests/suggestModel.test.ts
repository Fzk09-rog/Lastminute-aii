import { suggestModel } from "file:///home/claude/lastminute-ai/src/features/ai/providers.ts"
let bad = 0; const ok = (c: boolean, m: string) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) bad++ }
ok(suggestModel("groq", ["llama-3.1-8b-instant", "openai/gpt-oss-120b", "qwen/qwen3-32b"]) === "openai/gpt-oss-120b", "Groq: prefers the big model over the 8B one")
ok(suggestModel("gemini", ["gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"]) === "gemini-2.5-flash", "Gemini: newest plain 'flash'")
ok(suggestModel("mistral", ["codestral-latest", "mistral-large-latest", "mistral-small-latest"]) === "mistral-small-latest", "Mistral: small first (cheapest to run)")
ok(suggestModel("openrouter", ["a/b:free", "openrouter/free"]) === "openrouter/free", "OpenRouter: the free router first")
ok(suggestModel("nvidia", ["foo/bar-preview", "nvidia/llama-3.3-nemotron-super-49b-v1.5"]) === "nvidia/llama-3.3-nemotron-super-49b-v1.5", "NVIDIA: skips preview models, finds Nemotron Super")
ok(suggestModel("cerebras", ["something-unknown"]) === null, "no clear favourite -> says so instead of guessing")
ok(suggestModel("groq", []) === null, "empty list -> nothing")
Deno.exit(bad)
