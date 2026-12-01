-- Diario v2: tarea programada que revisa cada 15 min si toca enviar recordatorios.
-- El secreto del cron se genera dentro de la base de datos (Vault) y nunca sale de ella.
create extension if not exists pg_net;
create extension if not exists pg_cron;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'diary_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'diary_cron_secret');
  end if;
end $$;

select cron.unschedule('diary-reminders') where exists (select 1 from cron.job where jobname = 'diary-reminders');

select cron.schedule(
  'diary-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url     := 'https://dhhemqqzwqerfaxvscti.supabase.co/functions/v1/diary-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'diary_cron_secret')
    ),
    body    := '{"action":"cron"}'::jsonb
  );
  $$
);

-- La Edge Function usa el rol de servicio: necesita permisos explícitos en este proyecto.
grant select, insert, update, delete on
  public.diary_goals, public.diary_tasks, public.diary_journal_entries, public.diary_quotes,
  public.diary_habits, public.diary_habit_logs, public.diary_weekly_reviews,
  public.diary_settings, public.diary_push_subscriptions
to service_role;
