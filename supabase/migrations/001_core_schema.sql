-- LastMinute AI: Phase 2 core schema (academic structure, profiles, roles, enrollments) + security rules.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.

create type public.app_role as enum ('student', 'admin');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- Academic structure (managed by admins) ----------
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text,
  city text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.academic_regulations (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_years (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  regulation_id uuid references public.academic_regulations(id) on delete set null,
  year_number int not null check (year_number > 0),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  course_year_id uuid not null references public.course_years(id) on delete cascade,
  number int not null check (number > 0),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_year_id, number)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  name text not null,
  code text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  number int not null,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.academic_regulations (university_id);
create index on public.courses (university_id);
create index on public.course_years (course_id);
create index on public.course_years (regulation_id);
create index on public.semesters (course_year_id);
create index on public.subjects (semester_id);
create index on public.chapters (subject_id);

-- ---------- People ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Roles live in their own table so a student can never edit their own role.
create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  primary key (user_id, role)
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  university_id uuid not null references public.universities(id),
  course_id uuid not null references public.courses(id),
  course_year_id uuid not null references public.course_years(id),
  regulation_id uuid references public.academic_regulations(id),
  semester_id uuid not null references public.semesters(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Helper functions and triggers ----------
create or replace function public.has_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = _role)
$$;

-- When someone signs up, create their profile and give them the student role (never admin).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only allow combinations that really exist (semester belongs to year, year to course, course to university).
create or replace function public.validate_enrollment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1
    from public.semesters s
    join public.course_years cy on cy.id = s.course_year_id
    join public.courses c on c.id = cy.course_id
    where s.id = new.semester_id
      and cy.id = new.course_year_id
      and c.id = new.course_id
      and c.university_id = new.university_id
  ) then
    raise exception 'Invalid university, course, year or semester combination';
  end if;
  select regulation_id into new.regulation_id from public.course_years where id = new.course_year_id;
  return new;
end $$;

create trigger enrollments_validate
  before insert or update on public.enrollments
  for each row execute function public.validate_enrollment();

do $$
declare t text;
begin
  foreach t in array array['universities','academic_regulations','courses','course_years','semesters','subjects','chapters','profiles','enrollments']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.enrollments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['universities','academic_regulations','courses','course_years','semesters','subjects','chapters']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "admins manage %1$s" on public.%1$I for all to authenticated using (public.has_role(''admin'')) with check (public.has_role(''admin''))', t);
  end loop;
end $$;

-- Logged-in students can read active academic content.
create policy "read active universities" on public.universities for select to authenticated using (is_active);
create policy "read active regulations" on public.academic_regulations for select to authenticated using (is_active);
create policy "read active courses" on public.courses for select to authenticated using (is_active);
create policy "read course years" on public.course_years for select to authenticated using (true);
create policy "read semesters" on public.semesters for select to authenticated using (true);
create policy "read active subjects" on public.subjects for select to authenticated using (is_active);
create policy "read chapters" on public.chapters for select to authenticated using (true);

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.has_role('admin'));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Students can read their roles but nobody can change roles from the app.
create policy "own roles read" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role('admin'));

create policy "own enrollment read" on public.enrollments for select to authenticated using (user_id = auth.uid() or public.has_role('admin'));
create policy "own enrollment insert" on public.enrollments for insert to authenticated with check (user_id = auth.uid());
create policy "own enrollment update" on public.enrollments for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own enrollment delete" on public.enrollments for delete to authenticated using (user_id = auth.uid());

-- ---------- Permissions ----------
grant select, insert, update, delete on
  public.universities, public.academic_regulations, public.courses, public.course_years,
  public.semesters, public.subjects, public.chapters to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, update, delete on public.enrollments to authenticated;
grant execute on function public.has_role(public.app_role) to authenticated;
