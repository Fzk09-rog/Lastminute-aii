-- LastMinute AI: Phase 8 (manual UPI payments with admin approval)
-- Students can only CREATE a request and SUBMIT their UTR. Only an admin can approve. Premium is switched on by the approve function, never by the browser.

-- ---------- Plans (prices live here, never in the browser) ----------
create table public.plans (
  id text primary key,
  name text not null,
  price_inr numeric(10,2) not null check (price_inr > 0),
  duration_days int not null check (duration_days > 0),
  is_active boolean not null default true,
  sort_order int not null default 0
);
insert into public.plans (id, name, price_inr, duration_days, sort_order) values
  ('monthly',  'Premium Monthly',  99,  30,  1),
  ('semester', 'Premium Semester', 249, 183, 2)
on conflict (id) do nothing;
alter table public.plans enable row level security;
create policy "read active plans" on public.plans for select to authenticated using (is_active or public.has_role('admin'));
create policy "admins manage plans" on public.plans for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
grant select, insert, update on public.plans to authenticated;

-- Where students pay. The admin fills this in from Admin > Payments.
insert into public.app_settings (key, value) values
  ('payment_settings', '{"upi_id":"","payee_name":"LastMinute AI","support_contact":""}')
on conflict (key) do nothing;

-- ---------- Payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  plan_name text not null,
  amount_inr numeric(10,2) not null,
  duration_days int not null,
  reference text not null unique,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','submitted','approved','rejected','cancelled','revoked')),
  utr text,
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  reject_reason text,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The same UTR can never be used for two live payments.
create unique index payments_utr_unique on public.payments (utr) where utr is not null and status in ('submitted','approved');
create index on public.payments (user_id, created_at desc);
create index on public.payments (status, created_at);
create trigger set_updated_at before update on public.payments for each row execute function public.set_updated_at();

alter table public.payments enable row level security;
create policy "own payments read" on public.payments for select to authenticated using (user_id = auth.uid() or public.has_role('admin'));
-- No insert/update/delete policies: every change goes through the functions below.
grant select on public.payments to authenticated;
grant all on public.payments, public.plans to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.payments;
  end if;
end $$;

-- ---------- Student functions ----------
create or replace function public.get_payment_info()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'upi_id', coalesce(value ->> 'upi_id', ''),
    'payee_name', coalesce(value ->> 'payee_name', 'LastMinute AI'),
    'account_holder_name', coalesce(value ->> 'account_holder_name', ''),
    'support_contact', coalesce(value ->> 'support_contact', ''))
  from public.app_settings where key = 'payment_settings' and auth.uid() is not null
$$;
grant execute on function public.get_payment_info() to authenticated;

create or replace function public.create_payment_request(p_plan text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pl public.plans%rowtype; ref text; rec public.payments; open_count int; day_count int;
begin
  if auth.uid() is null then raise exception 'Please log in.'; end if;
  select * into pl from public.plans where id = p_plan and is_active;
  if not found then raise exception 'That plan is not available.'; end if;
  if coalesce((select value ->> 'upi_id' from public.app_settings where key = 'payment_settings'), '') = '' then
    raise exception 'Payments are not set up yet. Please contact support.';
  end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  update public.payments set status = 'cancelled' where user_id = auth.uid() and plan_id = p_plan and status = 'awaiting_payment';
  select count(*) into open_count from public.payments where user_id = auth.uid() and status in ('awaiting_payment','submitted');
  if open_count >= 3 then raise exception 'You already have payments waiting for verification. Please wait for them to be approved.'; end if;
  select count(*) into day_count from public.payments where user_id = auth.uid() and created_at > now() - interval '1 day';
  if day_count >= 10 then raise exception 'Too many payment attempts today. Please try again tomorrow.'; end if;
  loop
    ref := 'LM' || upper(substr(md5(random()::text || clock_timestamp()::text || auth.uid()::text), 1, 6));
    exit when not exists (select 1 from public.payments where reference = ref);
  end loop;
  insert into public.payments (user_id, plan_id, plan_name, amount_inr, duration_days, reference)
  values (auth.uid(), pl.id, pl.name, pl.price_inr, pl.duration_days, ref) returning * into rec;
  return to_jsonb(rec);
end $$;
grant execute on function public.create_payment_request(text) to authenticated;

create or replace function public.submit_payment_proof(p_id uuid, p_utr text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.payments; u text;
begin
  u := regexp_replace(coalesce(p_utr, ''), '\s', '', 'g');
  if u !~ '^[0-9]{12}$' then
    raise exception 'Enter the 12-digit UPI reference number (UTR) shown in your payment app.';
  end if;
  select * into rec from public.payments where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Payment not found.'; end if;
  if rec.status <> 'awaiting_payment' then raise exception 'This payment is already %.', replace(rec.status, '_', ' '); end if;
  if exists (select 1 from public.payments where utr = u and status in ('submitted','approved') and id <> p_id) then
    raise exception 'This UTR has already been used. Please check the number, or contact support.';
  end if;
  update public.payments set status = 'submitted', utr = u, submitted_at = now() where id = p_id returning * into rec;
  return to_jsonb(rec);
end $$;
grant execute on function public.submit_payment_proof(uuid, text) to authenticated;

create or replace function public.cancel_payment_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments set status = 'cancelled' where id = p_id and user_id = auth.uid() and status = 'awaiting_payment';
end $$;
grant execute on function public.cancel_payment_request(uuid) to authenticated;

-- ---------- Admin functions (each one checks the admin role itself) ----------
create or replace function public.admin_list_payments(p_status text default null)
returns table (id uuid, user_id uuid, user_name text, user_email text, plan_name text, amount_inr numeric, reference text,
               status text, utr text, created_at timestamptz, submitted_at timestamptz, decided_at timestamptz, reject_reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return query
    select p.id, p.user_id, pr.full_name, u.email::text, p.plan_name, p.amount_inr, p.reference, p.status, p.utr,
           p.created_at, p.submitted_at, p.decided_at, p.reject_reason
    from public.payments p
    left join public.profiles pr on pr.id = p.user_id
    left join auth.users u on u.id = p.user_id
    where p_status is null or p.status = p_status
    order by coalesce(p.submitted_at, p.created_at) desc
    limit 200;
end $$;
grant execute on function public.admin_list_payments(text) to authenticated;

create or replace function public.admin_approve_payment(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.payments; base timestamptz; sub_id uuid; valid_until timestamptz;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  select * into rec from public.payments where id = p_id for update;
  if not found then raise exception 'Payment not found.'; end if;
  if rec.status <> 'submitted' then raise exception 'Only submitted payments can be approved (this one is %).', replace(rec.status, '_', ' '); end if;
  -- if the student is already Premium, the new period starts when the current one ends
  select greatest(now(), coalesce(max(current_period_end), now())) into base
  from public.subscriptions where user_id = rec.user_id and status = 'active';
  valid_until := base + make_interval(days => rec.duration_days);
  insert into public.subscriptions (user_id, plan, status, current_period_end)
  values (rec.user_id, rec.plan_id, 'active', valid_until) returning id into sub_id;
  update public.payments set status = 'approved', decided_at = now(), decided_by = auth.uid(), subscription_id = sub_id
  where id = p_id returning * into rec;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'payment.approve', jsonb_build_object('payment_id', p_id, 'user_id', rec.user_id, 'amount', rec.amount_inr, 'utr', rec.utr, 'valid_until', valid_until));
  return jsonb_build_object('payment_id', p_id, 'valid_until', valid_until);
end $$;
grant execute on function public.admin_approve_payment(uuid) to authenticated;

create or replace function public.admin_reject_payment(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare rec public.payments;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  select * into rec from public.payments where id = p_id for update;
  if not found then raise exception 'Payment not found.'; end if;
  if rec.status <> 'submitted' then raise exception 'Only submitted payments can be rejected (this one is %).', replace(rec.status, '_', ' '); end if;
  update public.payments set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reject_reason = left(coalesce(nullif(trim(p_reason), ''), 'Payment could not be verified'), 200) where id = p_id;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'payment.reject', jsonb_build_object('payment_id', p_id, 'user_id', rec.user_id, 'utr', rec.utr, 'reason', p_reason));
end $$;
grant execute on function public.admin_reject_payment(uuid, text) to authenticated;

create or replace function public.admin_revoke_payment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare rec public.payments;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  select * into rec from public.payments where id = p_id for update;
  if not found then raise exception 'Payment not found.'; end if;
  if rec.status <> 'approved' then raise exception 'Only approved payments can be revoked.'; end if;
  update public.subscriptions set status = 'cancelled' where id = rec.subscription_id;
  update public.payments set status = 'revoked', decided_at = now(), decided_by = auth.uid() where id = p_id;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'payment.revoke', jsonb_build_object('payment_id', p_id, 'user_id', rec.user_id, 'utr', rec.utr));
end $$;
grant execute on function public.admin_revoke_payment(uuid) to authenticated;
