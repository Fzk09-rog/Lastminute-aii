# Phase 3 setup: materials, storage, reader, admin

1. Supabase > SQL Editor > New query. Paste all of `supabase/migrations/002_materials.sql` and Run.
   This creates the materials tables, the PRIVATE `materials` storage bucket and its security rules, bookmarks, progress, and 3 demo chapters per demo subject.
2. Upload the updated project to GitHub (see DEPLOY.md). Cloudflare rebuilds automatically.
3. Log in, open **Admin** (sidebar on laptop, Profile tab on phone) > **Study materials**, pick Demo University > B.Com > Year 2 > Semester 3, choose a subject, upload `docs/demo-sample-notes.pdf`, tick Published, Upload.
4. Open **Study Materials** in the student app and read it.

Notes
- Files are private. Students get a 10-minute signed link only if the database says they may read that file (free, or active Premium).
- "Show download button" only hides or shows the button. A file that can be viewed in a browser can always be saved by a determined user. Keep paid material watermarked or accept this limit.
- Max file size 25 MB, PDF only.
