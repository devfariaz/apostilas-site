alter table public.disciplines
  add column if not exists icon text not null default '✳';
