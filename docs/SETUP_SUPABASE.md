# Phase 2 setup: Supabase

## 1. Create the project
1. Go to supabase.com and sign up (the GitHub button is easiest).
2. Click **New project**. Name: `lastminute-ai`. Region: **South Asia (Mumbai)**.
3. Set a **database password** and save it in a password manager. Never share it.
4. Click **Create new project** and wait about 2 minutes.

## 2. Create the database
1. Left menu: **SQL Editor**, then **New query**.
2. Open `supabase/migrations/001_core_schema.sql`, copy ALL of it, paste it into the editor, click **Run**. Expect "Success. No rows returned".
3. New query again. Paste all of `supabase/seed.sql`, click **Run**. This adds sample "Demo University" data.

## 3. Connect the website
1. Supabase: **Project Settings**, then **API Keys** (or "API"). Copy the **Project URL** and the **anon / publishable** key.
   NEVER use the `service_role` / `secret` key in the website.
2. Cloudflare: your project, **Settings**, **Build**, **Variables and secrets** (the BUILD section). Add:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon/publishable key
3. Redeploy (Deployments, Retry build).

## 4. Tell Supabase your website address
Supabase: **Authentication**, **URL Configuration**:
- Site URL: your Cloudflare address (for example `https://lastminute-ai.yourname.workers.dev`)
- Redirect URLs: add the same address followed by `/**`

Without this, verification and reset-password emails will link to the wrong place.

## 5. Make yourself an admin (used from Phase 4)
Sign up on the website first. Then in the SQL Editor run (put your own email):
```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOUR_EMAIL_HERE'
on conflict do nothing;
```

## Notes
- Supabase's built-in email sender is limited to a few emails per hour. Fine for testing. Before launch we set up a proper email provider.
- To skip email verification while testing only: Authentication, Sign In / Providers, Email, turn off "Confirm email". Turn it back on before launch.
