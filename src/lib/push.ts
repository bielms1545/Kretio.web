import { db2, isDemo, supabase } from './db'

const FN = () => `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/diary-push`

export type PushSupport = 'ok' | 'demo' | 'unsupported' | 'ios-not-installed'

export function pushSupport(): PushSupport {
  if (isDemo) return 'demo'
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  if (ios && !standalone) return 'ios-not-installed'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

const toB64 = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''

export async function currentSubscription() {
  if (pushSupport() !== 'ok') return null
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

/** Pide permiso, se suscribe y guarda la suscripción de este dispositivo. */
export async function enablePush() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Has bloqueado las notificaciones. Actívalas en los ajustes del navegador.')
  const res = await fetch(`${FN()}?action=vapid`)
  if (!res.ok) throw new Error('No se pudo obtener la clave del servidor')
  const { publicKey } = (await res.json()) as { publicKey: string }
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) })
  }
  await db2.savePushSubscription({
    endpoint: sub.endpoint,
    p256dh: toB64(sub.getKey('p256dh')),
    auth: toB64(sub.getKey('auth')),
    user_agent: navigator.userAgent.slice(0, 200),
  })
  return sub
}

export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  await db2.deletePushSubscription(sub.endpoint)
  await sub.unsubscribe()
}

export async function sendTestPush() {
  const { data } = await supabase!.auth.getSession()
  const res = await fetch(FN(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify({ action: 'test' }),
  })
  const body = (await res.json()) as { sent?: number; error?: string }
  if (!res.ok) throw new Error(body.error ?? 'Error enviando la prueba')
  return body.sent ?? 0
}
