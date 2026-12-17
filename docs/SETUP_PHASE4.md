# Phase 4 setup: the rest of the admin dashboard

1. Supabase > SQL Editor: run `supabase/migrations/006_admin_content.sql` once.
2. Upload the project to GitHub so the new screens deploy.
3. Admin now has: Overview (real numbers), Academic structure, Subjects & chapters (with bulk chapters), Materials & papers (quick links for previous/model papers), Questions (add one / import CSV / manage), Students (search, give or remove Premium), Subscriptions, Payments, Announcements, AI settings & usage, Settings & audit log.

Notes
- Students see announcements behind the bell icon. They are not emailed or pushed.
- Premium answers in the questions bank are hidden from free students by the database, not just by the screen.
- Courses, years or semesters that students are enrolled in cannot be deleted; switch them off (inactive) instead.
- Admins can only be added in Supabase with SQL (shown on the Settings page).
- Previous papers use the Materials page with the type "Previous papers"; there is no separate table.
