# What has been tested

Automated checks run during development (no browser):
- Phase 2/3/5 SQL: run on PostgreSQL with stand-ins for Supabase. Checked: students cannot self-promote, subscribe, upload, fake AI messages, edit settings or read others' data; free/premium file rules; daily AI quota and 2-second burst guard; audit log on settings change.
- AI Edge Function: type-checked with Deno and run against simulated Supabase/OpenRouter (`supabase/functions/ai/function.test-harness.ts`, run with `deno run -A`). 13 checks: login required, quota before AI call, paid models blocked, fallback, refund on failure, prompt-injection text kept out of system rules, input validation.
- Front end: TypeScript build passes.

Not yet tested by me: real Supabase/OpenRouter calls, real devices, Razorpay (not built), PWA (not built). Test these manually after each phase.

Note: a headless browser was not available while building, so phone/desktop layouts were checked by reading the code and by your own screenshots, not by automated screenshots. Always check new screens on a real phone.

Phase 7 automated checks (49 in `supabase/functions/ai/function.test-harness.ts`, run with `deno run -A`): helpers (JSON extraction, question validation, option shuffling), the study-plan scheduler (days, hours per day, every chapter covered, mock on last day, warnings), mock test creation (answers never sent to the student, malformed AI output rejected, refund on failure), server-side grading (wrong answer count, out-of-range, other student's test, double submit), evaluator (marks clamped, prompt-injection kept out of system prompt), planner (Premium gating, past dates rejected before quota, tips failure still returns schedule).
Database checks on PostgreSQL: weekly free mock-test limit, planner premium-only, answer keys unreadable, students cannot write scores or others' exam dates.
