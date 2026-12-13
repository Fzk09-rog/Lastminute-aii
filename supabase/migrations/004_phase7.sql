-- LastMinute AI: Phase 7 (mock tests, study planner, exam dates, weekly limits)

-- ---------- New limits: planner + revision, and free mock test = 1 per WEEK ----------
update public.app_settings
set value = jsonb_set(
              jsonb_set(value, '{free}',    jsonb_build_object('planner', 0, 'revision', 0) || (value -> 'free')),
                               '{premium}', jsonb_build_object('planner', 5, 'revision', 20) || (value -> 'premium'))
where key = 'ai_limits';

update public.app_settings set value = jsonb_set(value, '{free,mock_test}', '5') where key = 'ai_limits';  -- daily cap; the weekly cap of 1 is what really limits free users

insert into public.app_settings (key, value) values ('ai_limits_weekly', '{"free":{"mock_test":1}}')
on conflict (key) do nothing;

-- Quota check now also supports weekly limits (Monday to Sunday, India time).
create or replace function public.ai_reserve(p_user uuid, p_feature text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tier text; lim int; used int; wlim int; wused int; new_id uuid; limits jsonb; wlimits jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  tier := case when public.ai_user_is_premium(p_user) then 'premium' else 'free' end;
  select value into limits from public.app_settings where key = 'ai_limits';
  select value into wlimits from public.app_settings where key = 'ai_limits_weekly';
  lim := coalesce((limits #>> array[tier, p_feature])::int, 0);
  wlim := (wlimits #>> array[tier, p_feature])::int;

  if exists (select 1 from public.ai_usage where user_id = p_user and created_at > now() - interval '2 seconds') then
    return jsonb_build_object('allowed', false, 'reason', 'too_fast', 'tier', tier);
  end if;

  select count(*) into used from public.ai_usage
  where user_id = p_user and feature = p_feature
    and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
    and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date;

  if used >= lim then
    return jsonb_build_object('allowed', false, 'reason', 'limit', 'used', used, 'limit', lim, 'tier', tier, 'period', 'day');
  end if;

  if wlim is not null then
    select count(*) into wused from public.ai_usage
    where user_id = p_user and feature = p_feature
      and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
      and (created_at at time zone 'Asia/Kolkata') >= date_trunc('week', now() at time zone 'Asia/Kolkata');
    if wused >= wlim then
      return jsonb_build_object('allowed', false, 'reason', 'limit', 'used', wused, 'limit', wlim, 'tier', tier, 'period', 'week');
    end if;
  end if;

  insert into public.ai_usage (user_id, feature, status) values (p_user, p_feature, 'reserved') returning id into new_id;
  return jsonb_build_object('allowed', true, 'usage_id', new_id, 'used', coalesce(wused, used) + 1, 'limit', coalesce(wlim, lim), 'tier', tier,
                            'period', case when wlim is not null then 'week' else 'day' end);
end $$;
revoke all on function public.ai_reserve(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_reserve(uuid, text) to service_role;

create or replace function public.get_ai_quota()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare tier text; limits jsonb; wlimits jsonb; result jsonb := '{}'::jsonb; f text; used int; lim int; wlim int; per text;
begin
  if auth.uid() is null then return null; end if;
  tier := case when public.ai_user_is_premium(auth.uid()) then 'premium' else 'free' end;
  select value into limits from public.app_settings where key = 'ai_limits';
  select value into wlimits from public.app_settings where key = 'ai_limits_weekly';
  for f in select jsonb_object_keys(limits -> tier) loop
    lim := (limits #>> array[tier, f])::int;
    wlim := (wlimits #>> array[tier, f])::int;
    if wlim is not null then
      per := 'week'; lim := wlim;
      select count(*) into used from public.ai_usage
      where user_id = auth.uid() and feature = f
        and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
        and (created_at at time zone 'Asia/Kolkata') >= date_trunc('week', now() at time zone 'Asia/Kolkata');
    else
      per := 'day';
      select count(*) into used from public.ai_usage
      where user_id = auth.uid() and feature = f
        and (status = 'ok' or (status = 'reserved' and created_at > now() - interval '5 minutes'))
        and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date;
    end if;
    result := result || jsonb_build_object(f, jsonb_build_object('used', used, 'limit', lim, 'period', per));
  end loop;
  return jsonb_build_object('tier', tier, 'features', result);
end $$;
grant execute on function public.get_ai_quota() to authenticated;

-- ---------- Mock tests ----------
-- Questions (WITHOUT answers) are visible to the student. Answers live in a separate table nobody but the server can read.
create table public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  subject_name text not null,
  chapter_title text,
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  question_count int not null,
  duration_seconds int not null,
  questions jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.mock_tests (user_id, created_at desc);

create table public.mock_test_keys (
  test_id uuid primary key references public.mock_tests(id) on delete cascade,
  answers jsonb not null
);

create table public.mock_test_attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null unique references public.mock_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null,
  score int not null,
  total int not null,
  time_taken_seconds int not null,
  results jsonb not null,
  submitted_at timestamptz not null default now()
);

alter table public.mock_tests enable row level security;
alter table public.mock_test_keys enable row level security;   -- no policies: students can never read answers directly
alter table public.mock_test_attempts enable row level security;
create policy "own tests read" on public.mock_tests for select to authenticated using (user_id = auth.uid());
create policy "own tests delete" on public.mock_tests for delete to authenticated using (user_id = auth.uid());
create policy "own attempts read" on public.mock_test_attempts for select to authenticated using (user_id = auth.uid());
grant select, delete on public.mock_tests to authenticated;
grant select on public.mock_test_attempts to authenticated;

-- ---------- Exam dates and study plans ----------
create table public.exam_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  exam_date date not null,
  created_at timestamptz not null default now()
);
create index on public.exam_dates (user_id, exam_date);
alter table public.exam_dates enable row level security;
create policy "own exams read" on public.exam_dates for select to authenticated using (user_id = auth.uid());
create policy "own exams insert" on public.exam_dates for insert to authenticated with check (user_id = auth.uid());
create policy "own exams delete" on public.exam_dates for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.exam_dates to authenticated;

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_date date not null,
  hours_per_day numeric(4,1) not null,
  plan jsonb not null,
  tips text,
  created_at timestamptz not null default now()
);
create index on public.study_plans (user_id, created_at desc);
alter table public.study_plans enable row level security;
create policy "own plans read" on public.study_plans for select to authenticated using (user_id = auth.uid());
create policy "own plans delete" on public.study_plans for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.study_plans to authenticated;

grant all on public.mock_tests, public.mock_test_keys, public.mock_test_attempts, public.exam_dates, public.study_plans to service_role;
