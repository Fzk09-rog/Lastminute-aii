# Multiple AI providers (fallback chain)

Order of steps matters: 1) SQL, 2) deploy the new `ai` function, 3) add keys as secrets, 4) upload the website, 5) test and order the routes.

1. Supabase > SQL Editor: run `supabase/migrations/007_ai_providers.sql` once.
2. Supabase > Edge Functions > ai > Code: replace everything with `supabase/functions/ai/index.ts`, Deploy updates.
3. Edge Functions > Secrets: add one secret per provider you want (exact names):
   - `GROQ_API_KEY` (console.groq.com/keys)
   - `NVIDIA_API_KEY` (build.nvidia.com, key starts with nvapi-)
   - `GEMINI_API_KEY` (aistudio.google.com/apikey)
   - `CEREBRAS_API_KEY` (cloud.cerebras.ai)
   - `MISTRAL_API_KEY` (console.mistral.ai)
   - `OPENROUTER_API_KEY` (already added)
4. Upload the website to GitHub.
5. Admin > AI settings & usage: switch routes on, press Test on each, put the best/fastest first, Save.

How it behaves
- The first switched-on route that has a key answers. If it is rate-limited, down or returns bad output, the next route is tried. A route that just failed is tried last for 30-60 seconds (5 minutes if its key is rejected).
- Routes marked "Paid" are never used unless "Allow Paid" is ticked. OpenRouter routes marked Free must be a :free model or openrouter/free.
- Keys are only ever stored as Supabase secrets. The website and the Test button never see or show them.
- Daily limits per student are unchanged and are checked before any provider is called.

Cautions
- Free tiers are designed for development and prototyping. Read each provider's terms before charging students, and expect limits to change.
- Some free tiers may use prompts to improve products (Gemini, Mistral free plan). Say so in your privacy policy.
- "Free tier" stays free only if you do NOT add billing to that provider account.
- Different models give different quality. Check mock tests and the evaluator after changing the order.

## Finding current model names (Find models)
Free model names are retired and renamed often (for example Groq returned 404 and NVIDIA returned 410 "end of life" for older Llama names). Do not guess names.
1. Supabase > Edge Functions > Deploy a new function > name it exactly `ai-models` > paste `supabase/functions/ai-models/index.ts` > Deploy. (It is separate from `ai`, so it cannot break student AI.)
2. Upload the website to GitHub.
3. Admin > AI settings & usage: on a route press **Find models**, click the model box and type to search, or press **Suggest one**, then **Test**, then Save.
Manual alternative: Groq lists models at console.groq.com/docs/models and NVIDIA at build.nvidia.com/models.
