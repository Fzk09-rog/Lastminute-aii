# What has been tested

Automated checks run during development (no browser):
- Phase 2/3/5 SQL: run on PostgreSQL with stand-ins for Supabase. Checked: students cannot self-promote, subscribe, upload, fake AI messages, edit settings or read others' data; free/premium file rules; daily AI quota and 2-second burst guard; audit log on settings change.
- AI Edge Function: type-checked with Deno and run against simulated Supabase/OpenRouter (`supabase/functions/ai/function.test-harness.ts`, run with `deno run -A`). 13 checks: login required, quota before AI call, paid models blocked, fallback, refund on failure, prompt-injection text kept out of system rules, input validation.
- Front end: TypeScript build passes.

Not yet tested by me: real Supabase/OpenRouter calls, real devices, Razorpay (not built), PWA (not built). Test these manually after each phase.

Note: a headless browser was not available while building, so phone/desktop layouts were checked by reading the code and by your own screenshots, not by automated screenshots. Always check new screens on a real phone.

Phase 7 automated checks (49 in `supabase/functions/ai/function.test-harness.ts`, run with `deno run -A`): helpers (JSON extraction, question validation, option shuffling), the study-plan scheduler (days, hours per day, every chapter covered, mock on last day, warnings), mock test creation (answers never sent to the student, malformed AI output rejected, refund on failure), server-side grading (wrong answer count, out-of-range, other student's test, double submit), evaluator (marks clamped, prompt-injection kept out of system prompt), planner (Premium gating, past dates rejected before quota, tips failure still returns schedule).
Database checks on PostgreSQL: weekly free mock-test limit, planner premium-only, answer keys unreadable, students cannot write scores or others' exam dates.

Phase 8 automated checks:
- Database (PostgreSQL): students cannot insert/edit payments or subscriptions, call admin functions, or change plan prices; UTR format enforced; a UTR cannot be reused while live (but can after a rejection); cannot approve twice or approve an unsubmitted payment; approve extends an existing Premium period (30 days -> 30, active + 183 -> 193); revoke removes Premium; audit log written.
- `payments` function (Deno, simulated): login required, only "notify" exists (no approve), one alert per payment, only for the owner's submitted payment, no email in the message, Telegram outage does not break payments.
- UPI link builder (Deno): literal @, 2-decimal amount, %20 spaces, no merchant-only parameters, escaping, ID validation.
Not tested by me: real UPI apps, real Telegram, realtime on your Supabase, phone layouts of the new pages.

Phase 4 automated checks (see `tests/`):
- `db_admin_content.sql` (PostgreSQL): announcements shown only to the right audience and only while live; students cannot post; Premium answers hidden from free students; drafts invisible; bulk import accepts good rows and reports bad ones without leaving partial data; structure generator is repeatable; courses with enrolled students cannot be deleted; students cannot call any admin function (list students, grant/cancel Premium, stats, audit, admins, import, generate).
- `questionCsv.test.ts` (Deno): the template is valid; quotes, commas, multi-line cells, lowercase letters, headers; bad rows reported with line numbers.
Not tested by me: the new admin screens in a browser, the bell on a phone, CSV import with a real Excel file.

Multi-provider checks (`supabase/functions/ai/function.test-harness.ts`, 72 total, plus `tests/db_ai_providers.sql`): fallback Groq -> NVIDIA, each provider gets its own key and address, plain request for non-OpenRouter providers, cooldown order, bad key sidelines a provider, switched-off / Paid / non-free OpenRouter routes never called, no keys -> clear message and no daily use spent, JSON retry on same provider, usage logging before the SQL step, admin-only status/test with no key leakage. Not tested by me: real calls to any provider, the new admin screen in a browser.
Model finder (`supabase/functions/ai-models/function.test-harness.ts`, 13 checks) and `tests/suggestModel.test.ts` (7 checks): admin only, hides non-chat models, strips Gemini's "models/" prefix, OpenRouter free-only, Mistral chat flag, plain-words errors, 500-item cap, key never returned.
