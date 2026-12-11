-- LastMinute AI: Phase 5 (AI settings, usage tracking, quotas, conversations, audit log)

-- ---------- Settings editable from the admin dashboard ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.app_settings enable row level security;
create policy "admins manage settings" on public.app_settings for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
grant select, insert, update on public.app_settings to authenticated;

insert into public.app_settings (key, value) values
  ('ai_models', '{"primary":"openrouter/free","fallbacks":["google/gemma-4-31b-it:free"],"allow_paid":false}'),
  ('ai_limits', '{
     "free":    {"chat":5,  "notes":2,  "questions":3,  "mock_test":0,  "evaluation":0},
     "premium": {"chat":30, "notes":20, "questions":20, "mock_test":10, "evaluation":10}
   }')
on conflict (key) do nothing;

-- ---------- Audit log ----------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
create policy "admins read audit" on public.audit_logs for select to authenticated using (public.has_role('admin'));
grant select on public.audit_logs to authenticated;

create or replace function public.log_settings_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'app_settings.' || lower(tg_op), jsonb_build_object('key', new.key, 'value', new.value));
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger app_settings_audit before insert or update on public.app_settings
  for each row execute function public.log_settings_change();

-- ---------- AI usage ----------
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  model text,
  prompt_tokens int,
  completion_tokens int,
  cost_usd numeric(12,6) default 0,
  status text not null default 'reserved' check (status in ('reserved','ok','error')),
  created_at timestamptz not null default now()
);
create index on public.ai_usage (user_id, created_at desc);
create index on public.ai_usage (created_at desc);
alter table public.ai_usage enable row level security;
create policy "own usage read" on public.ai_usage for select to authenticated
  using (user_id = auth.uid() or public.has_role('admin'));
grant select on public.ai_usage to authenticated;

-- ---------- Conversations (written only by the server) ----------
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.ai_conversations (user_id, updated_at desc);
alter table public.ai_conversations enable row level security;
create policy "own conversations read" on public.ai_conversations for select to authenticated using (user_id = auth.uid());
create policy "own conversations delete" on public.ai_conversations for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.ai_conversations to authenticated;

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index on public.ai_messages (conversation_id, created_at);
alter table public.ai_messages enable row level security;
create policy "own messages read" on public.ai_messages for select to authenticated using (user_id = auth.uid());
grant select on public.ai_messages to authenticated;

-- ---------- Quota logic (server decides; the app can only read its own numbers) ----------
create or replace function public.ai_user_is_premium(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subscriptions where user_id = p_user and status = 'active' and current_period_end > now())
      or exists (select 1 from public.user_roles where user_id = p_user and role = 'admin')
$$;
revoke all on function public.ai_user_is_premium(uuid) from public, anon, authenticated;

-- Called ONLY by the Edge Function (service role). Atomically checks the daily limit and reserves one use.
create or replace function public.ai_reserve(p_user uuid, p_feature text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tier text; lim int; used int; new_id uuid; limits jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  tier := case when public.ai_user_is_premium(p_user) then 'premium' else 'free' end;
  select value into limits from public.app_settings where key = 'ai_limits';
  lim := coalesce((limits #>> array[tier, p_feature])::int, 0);

  if exists (select 1 from public.ai_usage where user_id = p_user and created_at > now() - interval '2 seconds') then
    return jsonb_build_object('allowed', false, 'reason', 'too_fast', 'tier', tier);
  end if;

  select count(*) into used from public.ai_usage
  where user_id = p_user and feature = p_feature
    and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
    and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date;

  if used >= lim then
    return jsonb_build_object('allowed', false, 'reason', 'limit', 'used', used, 'limit', lim, 'tier', tier);
  end if;

  insert into public.ai_usage (user_id, feature, status) values (p_user, p_feature, 'reserved') returning id into new_id;
  return jsonb_build_object('allowed', true, 'usage_id', new_id, 'used', used + 1, 'limit', lim, 'tier', tier);
end $$;
revoke all on function public.ai_reserve(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_reserve(uuid, text) to service_role;

-- The app calls this to show "3 of 5 left today". Returns only the caller's own numbers.
create or replace function public.get_ai_quota()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare tier text; limits jsonb; result jsonb := '{}'::jsonb; f text; used int; lim int;
begin
  if auth.uid() is null then return null; end if;
  tier := case when public.ai_user_is_premium(auth.uid()) then 'premium' else 'free' end;
  select value into limits from public.app_settings where key = 'ai_limits';
  for f in select jsonb_object_keys(limits -> tier) loop
    lim := (limits #>> array[tier, f])::int;
    select count(*) into used from public.ai_usage
    where user_id = auth.uid() and feature = f
      and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
      and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date;
    result := result || jsonb_build_object(f, jsonb_build_object('used', used, 'limit', lim));
  end loop;
  return jsonb_build_object('tier', tier, 'features', result);
end $$;
grant execute on function public.get_ai_quota() to authenticated;
