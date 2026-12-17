-- LastMinute AI: Phase 4 (announcements, questions bank, admin tools)

-- ---------- Announcements ----------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  audience text not null default 'all' check (audience in ('all','premium','free')),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.announcements (is_active, starts_at desc);
alter table public.announcements enable row level security;
create policy "read live announcements" on public.announcements for select to authenticated using (
  public.has_role('admin') or (
    is_active and starts_at <= now() and (ends_at is null or ends_at > now())
    and (audience = 'all'
         or (audience = 'premium' and public.has_active_subscription())
         or (audience = 'free' and not public.has_active_subscription()))));
create policy "admins manage announcements" on public.announcements for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
grant select, insert, update, delete on public.announcements to authenticated;

create table public.announcement_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, announcement_id)
);
alter table public.announcement_reads enable row level security;
create policy "own reads select" on public.announcement_reads for select to authenticated using (user_id = auth.uid());
create policy "own reads insert" on public.announcement_reads for insert to authenticated with check (user_id = auth.uid());
grant select, insert on public.announcement_reads to authenticated;

-- ---------- Audit trail for content changes ----------
create or replace function public.log_admin_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), tg_table_name || '.' || lower(tg_op), jsonb_build_object('id', v ->> 'id', 'title', v ->> 'title'));
  return coalesce(new, old);
end $$;
create trigger announcements_audit after insert or update or delete on public.announcements for each row execute function public.log_admin_row_change();
create trigger materials_audit after insert or update or delete on public.study_materials for each row execute function public.log_admin_row_change();

-- ---------- Questions bank (answers are protected separately) ----------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  question_type text not null check (question_type in ('short','long','mcq')),
  marks int not null default 2 check (marks between 1 and 100),
  question_text text not null check (char_length(question_text) between 3 and 1500),
  is_premium boolean not null default false,
  is_published boolean not null default false,
  source_attribution text,
  academic_year text,
  verification_status public.verification_status not null default 'unverified',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.questions (subject_id, chapter_id);
create trigger set_updated_at before update on public.questions for each row execute function public.set_updated_at();
create trigger questions_chapter_check before insert or update on public.questions for each row execute function public.validate_material_chapter();

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  position int not null check (position between 1 and 6),
  option_text text not null check (char_length(option_text) between 1 and 300),
  unique (question_id, position)
);

create table public.question_answers (
  question_id uuid primary key references public.questions(id) on delete cascade,
  answer_text text not null check (char_length(answer_text) between 1 and 6000),
  correct_position int check (correct_position between 1 and 6),
  explanation text
);

alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_answers enable row level security;
create policy "read published questions" on public.questions for select to authenticated using (is_published or public.has_role('admin'));
create policy "admins manage questions" on public.questions for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "read options of visible questions" on public.question_options for select to authenticated using (
  exists (select 1 from public.questions q where q.id = question_id and (q.is_published or public.has_role('admin'))));
create policy "admins manage options" on public.question_options for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
-- Answers: free questions for everyone; Premium questions only for Premium students (checked by the database).
create policy "read allowed answers" on public.question_answers for select to authenticated using (
  public.has_role('admin') or exists (
    select 1 from public.questions q
    where q.id = question_id and q.is_published and (not q.is_premium or public.has_active_subscription())));
create policy "admins manage answers" on public.question_answers for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
grant select, insert, update, delete on public.questions, public.question_options, public.question_answers to authenticated;

-- ---------- Admin functions (each checks the admin role itself) ----------
create or replace function public.admin_generate_course_structure(p_course uuid, p_regulation uuid, p_years int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare y int; s int; cy uuid; made_y int := 0; made_s int := 0;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  if p_years < 1 or p_years > 6 then raise exception 'Years must be between 1 and 6.'; end if;
  if not exists (select 1 from public.courses where id = p_course) then raise exception 'Course not found.'; end if;
  for y in 1..p_years loop
    cy := null;
    select id into cy from public.course_years where course_id = p_course and regulation_id is not distinct from p_regulation and year_number = y;
    if cy is null then
      insert into public.course_years (course_id, regulation_id, year_number, name) values (p_course, p_regulation, y, 'Year ' || y) returning id into cy;
      made_y := made_y + 1;
    end if;
    for s in (2 * y - 1)..(2 * y) loop
      if not exists (select 1 from public.semesters where course_year_id = cy and number = s) then
        insert into public.semesters (course_year_id, number, name) values (cy, s, 'Semester ' || s);
        made_s := made_s + 1;
      end if;
    end loop;
  end loop;
  insert into public.audit_logs (actor_id, action, details) values (auth.uid(), 'course.generate_structure', jsonb_build_object('course_id', p_course, 'years', made_y, 'semesters', made_s));
  return jsonb_build_object('years', made_y, 'semesters', made_s);
end $$;
grant execute on function public.admin_generate_course_structure(uuid, uuid, int) to authenticated;

create or replace function public.admin_list_students(p_search text default null, p_limit int default 25, p_offset int default 0)
returns table (user_id uuid, full_name text, email text, phone text, joined_at timestamptz, university_name text, course_name text,
               semester_name text, premium_until timestamptz, is_admin boolean, total bigint)
language plpgsql stable security definer set search_path = public as $$
declare s text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return query
    select pr.id, pr.full_name, u.email::text, pr.phone, pr.created_at, un.name, c.name, sem.name,
           (select max(sb.current_period_end) from public.subscriptions sb where sb.user_id = pr.id and sb.status = 'active' and sb.current_period_end > now()),
           exists (select 1 from public.user_roles ur where ur.user_id = pr.id and ur.role = 'admin'),
           count(*) over ()
    from public.profiles pr
    join auth.users u on u.id = pr.id
    left join public.enrollments e on e.user_id = pr.id
    left join public.universities un on un.id = e.university_id
    left join public.courses c on c.id = e.course_id
    left join public.semesters sem on sem.id = e.semester_id
    where s is null or pr.full_name ilike '%' || s || '%' or u.email ilike '%' || s || '%' or pr.phone ilike '%' || s || '%'
    order by pr.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end $$;
grant execute on function public.admin_list_students(text, int, int) to authenticated;

create or replace function public.admin_grant_premium(p_user uuid, p_days int, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare base timestamptz; valid_until timestamptz;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  if p_days < 1 or p_days > 366 then raise exception 'Days must be between 1 and 366.'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Student not found.'; end if;
  select greatest(now(), coalesce(max(current_period_end), now())) into base from public.subscriptions where user_id = p_user and status = 'active';
  valid_until := base + make_interval(days => p_days);
  insert into public.subscriptions (user_id, plan, status, current_period_end) values (p_user, 'manual', 'active', valid_until);
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'premium.grant', jsonb_build_object('user_id', p_user, 'days', p_days, 'note', left(coalesce(p_note, ''), 200), 'valid_until', valid_until));
  return jsonb_build_object('valid_until', valid_until);
end $$;
grant execute on function public.admin_grant_premium(uuid, int, text) to authenticated;

create or replace function public.admin_cancel_premium(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  update public.subscriptions set status = 'cancelled' where user_id = p_user and status = 'active';
  get diagnostics n = row_count;
  insert into public.audit_logs (actor_id, action, details) values (auth.uid(), 'premium.cancel', jsonb_build_object('user_id', p_user, 'subscriptions', n));
  return n;
end $$;
grant execute on function public.admin_cancel_premium(uuid) to authenticated;

create or replace function public.admin_list_subscriptions(p_filter text default 'active')
returns table (id uuid, user_name text, user_email text, plan text, status text, current_period_end timestamptz, created_at timestamptz, amount_inr numeric, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return query
    select sb.id, pr.full_name, u.email::text, sb.plan, sb.status, sb.current_period_end, sb.created_at, p.amount_inr,
           case when p.id is null then 'manual' else 'payment' end
    from public.subscriptions sb
    left join public.profiles pr on pr.id = sb.user_id
    left join auth.users u on u.id = sb.user_id
    left join public.payments p on p.subscription_id = sb.id
    where case p_filter
            when 'active' then sb.status = 'active' and sb.current_period_end > now()
            when 'ended' then sb.status <> 'active' or sb.current_period_end <= now()
            else true end
    order by sb.created_at desc
    limit 200;
end $$;
grant execute on function public.admin_list_subscriptions(text) to authenticated;

create or replace function public.admin_overview_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare month_start timestamp := date_trunc('month', now() at time zone 'Asia/Kolkata');
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles),
    'new_students_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'premium_active', (select count(distinct user_id) from public.subscriptions where status = 'active' and current_period_end > now()),
    'pending_payments', (select count(*) from public.payments where status = 'submitted'),
    'revenue_month', (select coalesce(sum(amount_inr), 0) from public.payments where status = 'approved' and (decided_at at time zone 'Asia/Kolkata') >= month_start),
    'revenue_total', (select coalesce(sum(amount_inr), 0) from public.payments where status = 'approved'),
    'ai_requests_today', (select count(*) from public.ai_usage where status = 'ok' and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date),
    'ai_requests_7d', (select count(*) from public.ai_usage where status = 'ok' and created_at > now() - interval '7 days'),
    'materials', (select count(*) from public.study_materials where is_published),
    'questions', (select count(*) from public.questions where is_published),
    'live_announcements', (select count(*) from public.announcements where is_active and starts_at <= now() and (ends_at is null or ends_at > now())));
end $$;
grant execute on function public.admin_overview_stats() to authenticated;

create or replace function public.admin_list_audit(p_limit int default 100)
returns table (created_at timestamptz, actor_email text, action text, details jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return query
    select a.created_at, u.email::text, a.action, a.details
    from public.audit_logs a left join auth.users u on u.id = a.actor_id
    order by a.created_at desc limit least(greatest(p_limit, 1), 300);
end $$;
grant execute on function public.admin_list_audit(int) to authenticated;

create or replace function public.admin_list_admins()
returns table (user_id uuid, full_name text, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  return query
    select pr.id, pr.full_name, u.email::text
    from public.user_roles ur join public.profiles pr on pr.id = ur.user_id join auth.users u on u.id = ur.user_id
    where ur.role = 'admin' order by pr.created_at;
end $$;
grant execute on function public.admin_list_admins() to authenticated;

-- Bulk import of questions (the page reads the CSV; this saves up to 500 rows, skipping bad rows with a reason)
create or replace function public.admin_import_questions(p_subject uuid, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; i int := 0; ins int := 0; errs jsonb := '[]'::jsonb; qid uuid; ch uuid; typ text; qtext text; ans text; opts jsonb; n int; corr int;
begin
  if not public.has_role('admin') then raise exception 'Not allowed.'; end if;
  if not exists (select 1 from public.subjects where id = p_subject) then raise exception 'Subject not found.'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Import up to 500 rows at a time.'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    begin
      typ := lower(coalesce(r ->> 'type', '')); qtext := trim(coalesce(r ->> 'question', '')); ans := trim(coalesce(r ->> 'answer', ''));
      if typ not in ('short','long','mcq') then raise exception 'type must be short, long or mcq'; end if;
      if char_length(qtext) < 3 then raise exception 'question is empty'; end if;
      if ans = '' then raise exception 'answer is empty'; end if;
      ch := null;
      if nullif(r ->> 'chapter', '') is not null then
        select id into ch from public.chapters where subject_id = p_subject and number = (r ->> 'chapter')::int;
        if ch is null then raise exception 'chapter % not found in this subject', r ->> 'chapter'; end if;
      end if;
      opts := coalesce(r -> 'options', '[]'::jsonb); corr := null;
      if typ = 'mcq' then
        n := jsonb_array_length(opts);
        if n < 2 or n > 6 then raise exception 'an MCQ needs 2 to 6 options'; end if;
        corr := (r ->> 'correct')::int;
        if corr is null or corr < 1 or corr > n then raise exception 'correct option must be between 1 and %', n; end if;
      end if;
      insert into public.questions (subject_id, chapter_id, question_type, marks, question_text, is_premium, is_published, source_attribution, academic_year)
      values (p_subject, ch, typ,
              coalesce(nullif(r ->> 'marks', '')::int, case typ when 'long' then 8 when 'mcq' then 1 else 2 end),
              qtext, coalesce((r ->> 'premium')::boolean, false), coalesce((r ->> 'published')::boolean, true),
              nullif(r ->> 'source', ''), nullif(r ->> 'year', ''))
      returning id into qid;
      if typ = 'mcq' then
        insert into public.question_options (question_id, position, option_text)
        select qid, (t.ord)::int, left(trim(t.val), 300) from jsonb_array_elements_text(opts) with ordinality as t(val, ord);
      end if;
      insert into public.question_answers (question_id, answer_text, correct_position) values (qid, ans, corr);
      ins := ins + 1;
    exception when others then
      errs := errs || jsonb_build_object('row', i, 'message', sqlerrm);
    end;
  end loop;
  insert into public.audit_logs (actor_id, action, details) values (auth.uid(), 'questions.import', jsonb_build_object('subject_id', p_subject, 'inserted', ins, 'rejected', jsonb_array_length(errs)));
  return jsonb_build_object('inserted', ins, 'errors', errs);
end $$;
grant execute on function public.admin_import_questions(uuid, jsonb) to authenticated;

grant all on public.announcements, public.announcement_reads, public.questions, public.question_options, public.question_answers to service_role;
