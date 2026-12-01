-- Diario v2: hábitos, revisión semanal, ajustes y notificaciones push

-- ───────────── Hábitos ─────────────
create table if not exists public.diary_habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  emoji       text not null default '✅' check (char_length(emoji) <= 16),
  -- Días en que toca: 0 = lunes … 6 = domingo
  days        smallint[] not null default '{0,1,2,3,4,5,6}',
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists diary_habits_user_idx on public.diary_habits (user_id);

create table if not exists public.diary_habit_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id    uuid not null references public.diary_habits(id) on delete cascade,
  day         date not null,
  created_at  timestamptz not null default now(),
  unique (habit_id, day)
);
create index if not exists diary_habit_logs_user_day_idx on public.diary_habit_logs (user_id, day);

-- ───────────── Revisión semanal ─────────────
create table if not exists public.diary_weekly_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start  date not null, -- lunes de la semana
  rating      smallint check (rating between 1 and 10),
  wins        text not null default '',
  lessons     text not null default '',
  next_focus  text not null default '',
  updated_at  timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ───────────── Ajustes (recordatorios) ─────────────
create table if not exists public.diary_settings (
  user_id            uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  timezone           text not null default 'Europe/Madrid',
  morning_enabled    boolean not null default true,
  morning_time       time not null default '08:00',
  evening_enabled    boolean not null default true,
  evening_time       time not null default '22:00',
  last_morning_sent  date,
  last_evening_sent  date,
  updated_at         timestamptz not null default now()
);

-- ───────────── Suscripciones push (un registro por dispositivo) ─────────────
create table if not exists public.diary_push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text not null default '',
  created_at  timestamptz not null default now()
);

-- ───────────── RLS + permisos ─────────────
do $$
declare t text;
begin
  foreach t in array array['diary_habits', 'diary_habit_logs', 'diary_weekly_reviews', 'diary_settings', 'diary_push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "diary own rows" on public.%I', t);
    execute format(
      'create policy "diary own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Un registro de hábito solo puede apuntar a un hábito propio
create or replace function public.diary_check_habit_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.diary_habits h where h.id = new.habit_id and h.user_id = new.user_id) then
    raise exception 'habit not found';
  end if;
  return new;
end $$;
drop trigger if exists diary_habit_logs_owner on public.diary_habit_logs;
create trigger diary_habit_logs_owner before insert or update on public.diary_habit_logs
  for each row execute function public.diary_check_habit_owner();

-- ───────────── Secretos para notificaciones (Vault) ─────────────
-- Las claves VAPID las genera la propia Edge Function la primera vez y las guarda aquí.
-- Estas funciones solo las puede ejecutar el rol de servicio (la Edge Function).
create or replace function public.diary_get_secret(p_name text) returns text
language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1
$$;

create or replace function public.diary_set_secret(p_name text, p_value text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from vault.secrets where name = p_name) then
    return; -- no sobrescribir
  end if;
  perform vault.create_secret(p_value, p_name);
end $$;

revoke all on function public.diary_get_secret(text) from public, anon, authenticated;
revoke all on function public.diary_set_secret(text, text) from public, anon, authenticated;
grant execute on function public.diary_get_secret(text) to service_role;
grant execute on function public.diary_set_secret(text, text) to service_role;
revoke all on function public.diary_check_habit_owner() from public, anon, authenticated;
