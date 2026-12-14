# Phase 8 setup: manual UPI payments with admin approval

1. Supabase > SQL Editor: run `supabase/migrations/005_payments.sql` once.
2. Supabase > Edge Functions > Deploy a new function > name `payments`: paste `supabase/functions/payments/index.ts`.
3. (Optional, for phone alerts) Telegram: message @BotFather, send /newbot, copy the token. Message @userinfobot to get your numeric id. Open your new bot and press Start. In Supabase > Edge Functions > Secrets add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. Optionally `SITE_URL` (your website address).
4. Upload the project to GitHub.
5. Admin > Payments: enter your UPI ID, name and support contact, check the plan prices, Save.

How it works: student taps Buy (server creates a request with a reference), pays in their UPI app, enters the 12-digit UTR, a 5-minute tracker starts. You get an in-app alert with a sound (and Telegram if set up), check your own UPI/bank app, tick the confirmation box and Approve. The database function then switches Premium on. Buying again while Premium extends the end date.

Safety rules built in: prices come from the database; a UTR can only be used once; only admins can approve; every approve/reject/revoke is written to the audit log; the alert function cannot approve anything.

Known limits: some UPI apps (notably Google Pay) can refuse payments to a personal UPI ID from a link, so the page also shows a QR code and the UPI ID. Real background phone notifications arrive with the installable app (Phase 9). Collecting business payments on a personal UPI ID may breach your bank or UPI app terms; consider a business account or a payment gateway as you grow, and keep records for tax.
