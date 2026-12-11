# Phase 5 setup: AI features

1. OpenRouter: create an account at openrouter.ai, then Keys > Create key. Keep the key private.
2. Supabase SQL Editor: run `supabase/migrations/003_ai.sql` once.
3. Supabase > Edge Functions > Secrets: add `OPENROUTER_API_KEY` = your key. (SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided automatically.)
4. Supabase > Edge Functions > Deploy a new function > Via Editor. Name it exactly `ai`. Paste all of `supabase/functions/ai/index.ts`. Deploy.
5. Upload the project to GitHub so the new screens deploy.
6. Admin > AI settings & usage: check the model IDs and daily limits.

Limits to know
- OpenRouter free (:free) models: 20 requests/minute and 50 requests/day for your WHOLE account (1,000/day after buying $10 credits). Enough for testing, not for real students.
- Free providers may log or train on prompts. Say so in your privacy policy, or use a paid model before launch.
- AI answers are not yet grounded in uploaded PDFs. That is Phase 6 (RAG).
