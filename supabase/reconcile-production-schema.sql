-- Reconciliação aditiva do esquema usado pelo site em produção.
-- Não apaga tabelas, dados, perfis nem usuários do Supabase Auth.
-- Execute após confirmar que está no projeto correto (xdabgpkiwjqxvrwosilm).

begin;

-- Campos consultados pelo middleware e pelas páginas atuais.
alter table public.profiles
  add column if not exists can_access_teacher_guides boolean not null default false,
  add column if not exists is_alumni boolean not null default false,
  add column if not exists year_level smallint;

alter table public.disciplines
  add column if not exists year_level smallint,
  add column if not exists icon text not null default '🎮',
  add column if not exists skills text[] not null default '{}',
  add column if not exists competencies text[] not null default '{}';

alter table public.apostilas
  add column if not exists keyword_required boolean not null default false;

-- Atribuições e anotações próprias continuam associadas às contas já existentes.
create table if not exists public.lesson_access_keys (
  discipline_slug text not null references public.disciplines(slug) on update cascade on delete cascade,
  lesson_slug text not null,
  keyword text not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (discipline_slug, lesson_slug),
  unique (keyword),
  foreign key (discipline_slug, lesson_slug)
    references public.apostilas(discipline_slug, slug) on update cascade on delete cascade
);

create table if not exists public.lesson_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  discipline_slug text not null references public.disciplines(slug) on update cascade on delete cascade,
  lesson_slug text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, discipline_slug, lesson_slug),
  foreign key (discipline_slug, lesson_slug)
    references public.apostilas(discipline_slug, slug) on update cascade on delete cascade
);

alter table public.lesson_access_keys enable row level security;
alter table public.lesson_unlocks enable row level security;
drop policy if exists "Admins manage lesson access keys" on public.lesson_access_keys;
create policy "Admins manage lesson access keys" on public.lesson_access_keys for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active));
drop policy if exists "Users read own lesson unlocks" on public.lesson_unlocks;
create policy "Users read own lesson unlocks" on public.lesson_unlocks for select to authenticated using (user_id = auth.uid());

create or replace function public.unlock_lesson_with_keyword(target_discipline text, target_lesson text, provided_keyword text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null or not exists (
    select 1 from public.profiles p where p.id = current_user_id and p.is_active
  ) then
    raise exception 'Conta ativa necessária';
  end if;
  if not exists (
    select 1 from public.lesson_access_keys k
    where k.discipline_slug = target_discipline
      and k.lesson_slug = target_lesson
      and k.keyword = provided_keyword
  ) then
    return false;
  end if;
  insert into public.lesson_unlocks(user_id, discipline_slug, lesson_slug)
  values (current_user_id, target_discipline, target_lesson)
  on conflict (user_id, discipline_slug, lesson_slug) do nothing;
  return true;
end;
$$;
revoke all on function public.unlock_lesson_with_keyword(text, text, text) from public, anon;
grant execute on function public.unlock_lesson_with_keyword(text, text, text) to authenticated;

-- Relação de configurações do site (sem inserir conteúdo inicial).
create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings" on public.site_settings for select using (true);
drop policy if exists "Admins can manage site settings" on public.site_settings;
create policy "Admins can manage site settings" on public.site_settings for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active));

create table if not exists public.logs_health (
  id bigint generated always as identity primary key,
  checked_at timestamptz not null default now(),
  status text not null default 'ok' check (status in ('ok', 'error'))
);
alter table public.logs_health enable row level security;
revoke all on table public.logs_health from anon, authenticated;
grant all on table public.logs_health to service_role;

-- Tabelas e campos dos guias: políticas de leitura de professores são mantidas
-- separadas nesta migração até revisão explícita, com escrita limitada a admins.
create table if not exists public.teacher_guides (
  id uuid primary key default gen_random_uuid(),
  discipline_slug text not null references public.disciplines(slug) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  source_filename text,
  storage_path text unique,
  page_count integer not null default 1 check (page_count > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (discipline_slug, module_id)
);

create table if not exists public.teacher_guide_chapters (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.teacher_guides(id) on delete cascade,
  slug text not null,
  title text not null,
  chapter_order integer not null check (chapter_order > 0),
  content_markdown text not null default '',
  theory_markdown text not null default '',
  bench_markdown text not null default '',
  student_practice_markdown text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guide_id, slug),
  unique (guide_id, chapter_order)
);

create table if not exists public.teacher_guide_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.teacher_guide_chapters(id) on delete cascade,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, chapter_id)
);

-- Convergência de tabelas preexistentes parciais, sem sobrescrever conteúdo.
alter table public.teacher_guides
  add column if not exists title text,
  add column if not exists source_filename text,
  add column if not exists storage_path text,
  add column if not exists page_count integer not null default 1,
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
alter table public.teacher_guide_chapters
  add column if not exists slug text,
  add column if not exists title text,
  add column if not exists chapter_order integer,
  add column if not exists content_markdown text not null default '',
  add column if not exists theory_markdown text not null default '',
  add column if not exists bench_markdown text not null default '',
  add column if not exists student_practice_markdown text not null default '',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.teacher_guides enable row level security;
alter table public.teacher_guide_chapters enable row level security;
alter table public.teacher_guide_notes enable row level security;
drop policy if exists "Admins manage teacher guides" on public.teacher_guides;
create policy "Admins manage teacher guides" on public.teacher_guides for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active));
drop policy if exists "Admins manage teacher guide chapters" on public.teacher_guide_chapters;
create policy "Admins manage teacher guide chapters" on public.teacher_guide_chapters for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active));
drop policy if exists "Admins manage own teacher guide notes" on public.teacher_guide_notes;
create policy "Admins manage own teacher guide notes" on public.teacher_guide_notes for all to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active))
  with check (user_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active));

-- Funções de administração exigidas pelas telas. Não inserem nem removem usuários.
create or replace function public.admin_list_administrators()
returns table (id uuid, email text, full_name text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active) then raise exception 'Acesso administrativo necessário'; end if;
  return query select p.id, p.email, p.full_name, p.created_at from public.profiles p where p.role = 'admin' order by p.created_at;
end;
$$;

revoke all on function public.admin_list_administrators() from public, anon;
grant execute on function public.admin_list_administrators() to authenticated;

notify pgrst, 'reload schema';
commit;
