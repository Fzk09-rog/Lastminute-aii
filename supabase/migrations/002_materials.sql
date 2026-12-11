-- LastMinute AI: Phase 3 (study materials, private PDF storage, bookmarks, progress, subscription check)

create type public.material_type as enum
  ('complete_notes','chapter_notes','important_questions','answers','previous_paper','model_paper','quick_revision');
create type public.verification_status as enum ('unverified','verified','demo');

-- ---------- Subscriptions (read-only for students; written only by the server in Phase 8) ----------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null,
  status text not null default 'active' check (status in ('active','expired','cancelled','pending')),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
create policy "own subscriptions read" on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or public.has_role('admin'));
grant select on public.subscriptions to authenticated;

create or replace function public.has_active_subscription()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions
    where user_id = auth.uid() and status = 'active' and current_period_end > now()
  )
$$;
grant execute on function public.has_active_subscription() to authenticated;

-- ---------- Study materials ----------
create table public.study_materials (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  material_type public.material_type not null,
  title text not null,
  description text,
  file_path text not null unique,
  file_size bigint,
  is_premium boolean not null default false,
  allow_download boolean not null default false,
  source_attribution text,
  academic_year text,
  verification_status public.verification_status not null default 'unverified',
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.study_materials (subject_id);
create index on public.study_materials (chapter_id);
create index on public.study_materials (material_type);
create trigger set_updated_at before update on public.study_materials
  for each row execute function public.set_updated_at();

create or replace function public.validate_material_chapter()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.chapter_id is not null and not exists
     (select 1 from public.chapters where id = new.chapter_id and subject_id = new.subject_id) then
    raise exception 'Chapter does not belong to the selected subject';
  end if;
  return new;
end $$;
create trigger materials_validate before insert or update on public.study_materials
  for each row execute function public.validate_material_chapter();

alter table public.study_materials enable row level security;
create policy "read published materials" on public.study_materials for select to authenticated
  using (is_published or public.has_role('admin'));
create policy "admins manage materials" on public.study_materials for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
grant select, insert, update, delete on public.study_materials to authenticated;

-- ---------- Bookmarks and progress ----------
create table public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.study_materials(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, material_id)
);
alter table public.bookmarks enable row level security;
create policy "own bookmarks read" on public.bookmarks for select to authenticated using (user_id = auth.uid());
create policy "own bookmarks insert" on public.bookmarks for insert to authenticated with check (user_id = auth.uid());
create policy "own bookmarks delete" on public.bookmarks for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.bookmarks to authenticated;

create table public.study_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.study_materials(id) on delete cascade,
  last_page int not null default 1 check (last_page > 0),
  completed boolean not null default false,
  last_opened_at timestamptz not null default now(),
  primary key (user_id, material_id)
);
alter table public.study_progress enable row level security;
create policy "own progress read" on public.study_progress for select to authenticated using (user_id = auth.uid());
create policy "own progress insert" on public.study_progress for insert to authenticated with check (user_id = auth.uid());
create policy "own progress update" on public.study_progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.study_progress to authenticated;

-- ---------- Private file storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

-- A file can be opened only if its material is published AND (free OR the user has an active subscription). Admins can open everything.
create or replace function public.can_read_material_file(object_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.study_materials m
    where m.file_path = object_name
      and m.is_published
      and (not m.is_premium or public.has_active_subscription())
  )
$$;
grant execute on function public.can_read_material_file(text) to authenticated;

create policy "materials read by entitlement" on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (public.has_role('admin') or public.can_read_material_file(name)));
create policy "materials admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.has_role('admin'));
create policy "materials admin update" on storage.objects for update to authenticated
  using (bucket_id = 'materials' and public.has_role('admin'));
create policy "materials admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.has_role('admin'));

-- ---------- DEMO chapters for the sample subjects (labelled demo) ----------
insert into public.chapters (subject_id, number, title)
select s.id, g.n, 'Demo Chapter ' || g.n
from public.subjects s cross join generate_series(1, 3) as g(n)
where s.code like 'DEMO-%'
  and not exists (select 1 from public.chapters c where c.subject_id = s.id);
