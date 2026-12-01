// Edge Function: notificaciones push del Diario.
//
//   GET  ?action=vapid          → clave pública VAPID (para suscribirse desde el navegador)
//   POST {action:"test"}        → notificación de prueba al usuario que llama (requiere JWT)
//   POST {action:"cron"}        → recordatorios de mañana/noche (requiere cabecera x-cron-secret)
//
// Las claves VAPID se generan la primera vez y se guardan cifradas en Vault.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import webpush from 'npm:web-push@3.6.7'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function getSecret(name: string): Promise<string | null> {
  const { data, error } = await admin.rpc('diary_get_secret', { p_name: name })
  if (error) throw new Error(error.message)
  return (data as string | null) ?? null
}

let vapidReady: Promise<string> | null = null
function ensureVapid(): Promise<string> {
  vapidReady ??= (async () => {
    let pub = await getSecret('diary_vapid_public')
    let priv = await getSecret('diary_vapid_private')
    if (!pub || !priv) {
      const keys = webpush.generateVAPIDKeys()
      await admin.rpc('diary_set_secret', { p_name: 'diary_vapid_public', p_value: keys.publicKey })
      await admin.rpc('diary_set_secret', { p_name: 'diary_vapid_private', p_value: keys.privateKey })
      // Releer por si otra ejecución las creó a la vez
      pub = await getSecret('diary_vapid_public')
      priv = await getSecret('diary_vapid_private')
    }
    webpush.setVapidDetails('mailto:diario@example.com', pub!, priv!)
    return pub!
  })()
  vapidReady.catch(() => (vapidReady = null))
  return vapidReady
}

interface Payload {
  title: string
  body: string
  url?: string
  tag?: string
}

/** Envía a todos los dispositivos del usuario. Borra suscripciones caducadas. */
async function sendToUser(userId: string, payload: Payload) {
  await ensureVapid()
  const { data: subs, error } = await admin
    .from('diary_push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
  let sent = 0
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 3 },
      )
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await admin.from('diary_push_subscriptions').delete().eq('id', s.id)
      else console.error('push error', code, (e as Error).message)
    }
  }
  return { devices: subs?.length ?? 0, sent }
}

/** Fecha (YYYY-MM-DD) y minutos desde medianoche en la zona horaria del usuario. */
function localNow(tz: string) {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date())
  } catch {
    return localNow('Europe/Madrid')
  }
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return { day: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
}
const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
// Se envía si estamos en la ventana [hora, hora + 2h) y aún no se ha enviado hoy
const due = (now: number, at: string) => now >= toMinutes(at) && now < toMinutes(at) + 120

async function runCron() {
  const { data: rows, error } = await admin.from('diary_settings').select('*')
  if (error) throw new Error(error.message)
  const results: unknown[] = []
  for (const s of rows ?? []) {
    const { day, minutes } = localNow(s.timezone)

    if (s.morning_enabled && s.last_morning_sent !== day && due(minutes, s.morning_time)) {
      const { data: tasks } = await admin.from('diary_tasks').select('is_top, done').eq('user_id', s.user_id).eq('day', day)
      const n = tasks?.length ?? 0
      const body = n
        ? `Tienes ${n} ${n === 1 ? 'tarea' : 'tareas'} para hoy. Elige tu Top 3 y a por ello.`
        : 'Apunta lo que tienes que hacer hoy y elige tu Top 3.'
      const r = await sendToUser(s.user_id, { title: 'Buenos días ☀️', body, url: '/#hoy', tag: 'morning' })
      await admin.from('diary_settings').update({ last_morning_sent: day }).eq('user_id', s.user_id)
      results.push({ kind: 'morning', ...r })
    }

    if (s.evening_enabled && s.last_evening_sent !== day && due(minutes, s.evening_time)) {
      const { data: entry } = await admin
        .from('diary_journal_entries').select('productivity').eq('user_id', s.user_id).eq('day', day).maybeSingle()
      if (!entry?.productivity) {
        const { data: tasks } = await admin.from('diary_tasks').select('done').eq('user_id', s.user_id).eq('day', day)
        const done = tasks?.filter((t) => t.done).length ?? 0
        const total = tasks?.length ?? 0
        const body = total
          ? `Has hecho ${done} de ${total} tareas. Tómate 2 minutos para evaluar tu día.`
          : 'Tómate 2 minutos para evaluar tu día y escribir en tu diario.'
        const r = await sendToUser(s.user_id, { title: '¿Cómo ha ido el día? 🌙', body, url: '/#diario', tag: 'evening' })
        results.push({ kind: 'evening', ...r })
      }
      await admin.from('diary_settings').update({ last_evening_sent: day }).eq('user_id', s.user_id)
    }
  }
  return results
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = new URL(req.url)
    if (req.method === 'GET' && url.searchParams.get('action') === 'vapid') {
      return json({ publicKey: await ensureVapid() })
    }
    if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

    const body = await req.json().catch(() => ({}))

    if (body.action === 'cron') {
      const expected = await getSecret('diary_cron_secret')
      if (!expected || req.headers.get('x-cron-secret') !== expected) return json({ error: 'No autorizado' }, 401)
      return json({ ok: true, results: await runCron() })
    }

    if (body.action === 'test') {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      const { data, error } = await admin.auth.getUser(token)
      if (error || !data.user) return json({ error: 'No autorizado' }, 401)
      const r = await sendToUser(data.user.id, {
        title: 'Diario',
        body: 'Las notificaciones funcionan ✓',
        url: '/#hoy',
        tag: 'test',
      })
      return json({ ok: true, ...r })
    }

    return json({ error: 'Acción desconocida' }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: (e as Error).message }, 500)
  }
})
