# Phase 7 setup: mock tests, planner, answer evaluator, quick revision

1. Supabase > SQL Editor > New query: paste all of `supabase/migrations/004_phase7.sql`, Run (once).
2. Supabase > Edge Functions > ai > Code: replace everything with `supabase/functions/ai/index.ts`, Deploy updates.
3. Upload the project to GitHub so the new screens deploy.
4. Admin > AI settings & usage: check the new limits (revision, planner, weekly free mock tests).

Notes
- Mock test answers are stored in a table students cannot read. Grading happens on the server when the test is submitted.
- The study plan schedule is built by code (always works). The AI only adds the written tips; if the AI is down the plan is still returned.
- Planner and answer evaluator are Premium (free limit 0). Free plan gets 1 mock test per week. All limits are editable in the admin screen.
