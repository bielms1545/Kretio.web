-- Diario personal: esquema inicial
-- Las tablas llevan prefijo diary_ para convivir con otras apps en el mismo proyecto.
-- Ejecutar en Supabase → SQL Editor (o con `supabase db push`).
-- Todas las tablas usan Row Level Security: cada usuario solo ve y modifica sus filas.

-- ───────────── Objetivos (vida → año → mes → semana) ─────────────
create table if not exists public.diary_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 300),
  horizon     text not null check (horizon in ('life', 'year', 'month', 'week')),
  parent_id   uuid references public.diary_goals(id) on delete set null,
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists diary_goals_user_idx on public.diary_goals (user_id, horizon);

-- ───────────── Tareas del día ─────────────
create table if not exists public.diary_tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 300),
  day         date not null,
  done        boolean not null default false,
  done_at     timestamptz,
  is_top      boolean not null default false,
  goal_id     uuid references public.diary_goals(id) on delete set null,
  position    double precision not null default extract(epoch from now()),
  created_at  timestamptz not null default now()
);
create index if not exists diary_tasks_user_day_idx on public.diary_tasks (user_id, day);
create index if not exists diary_tasks_goal_idx on public.diary_tasks (goal_id);

-- ───────────── Diario / evaluación del día ─────────────
create table if not exists public.diary_journal_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null,
  productivity  smallint check (productivity between 1 and 10),
  mood          smallint check (mood between 1 and 5),
  energy        smallint check (energy between 1 and 5),
  sleep_hours   numeric(3,1) check (sleep_hours between 0 and 24),
  went_well     text not null default '',
  improve       text not null default '',
  grateful      text not null default '',
  notes         text not null default '',
  updated_at    timestamptz not null default now(),
  unique (user_id, day)
);

-- ───────────── Frases ─────────────
create table if not exists public.diary_quotes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 2000),
  author      text not null default '',
  pinned      boolean not null default false,
  created_at  timestamptz not null default now()
);
-- Solo una frase fijada por usuario
create unique index if not exists diary_quotes_one_pinned on public.diary_quotes (user_id) where pinned;

-- ───────────── Row Level Security ─────────────
alter table public.diary_goals           enable row level security;
alter table public.diary_tasks           enable row level security;
alter table public.diary_journal_entries enable row level security;
alter table public.diary_quotes          enable row level security;

do $$
declare t text;
begin
  foreach t in array array['diary_goals', 'diary_tasks', 'diary_journal_entries', 'diary_quotes'] loop
    execute format('drop policy if exists "diary own rows" on public.%I', t);
    execute format(
      'create policy "diary own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ───────────── Permisos ─────────────
-- Solo usuarios con sesión iniciada; RLS limita además cada fila a su dueño.
revoke all on public.diary_goals, public.diary_tasks, public.diary_journal_entries, public.diary_quotes from anon;
grant select, insert, update, delete
  on public.diary_goals, public.diary_tasks, public.diary_journal_entries, public.diary_quotes
  to authenticated;
