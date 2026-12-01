import { useEffect, useState } from 'react'
import { db2, isDemo, supabase } from '../lib/db'
import { currentSubscription, disablePush, enablePush, pushSupport, sendTestPush } from '../lib/push'
import type { Settings } from '../lib/types'
import { useAction, useToast } from '../lib/ui'

const defaults = (): Settings => ({
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
  morning_enabled: true,
  morning_time: '08:00',
  evening_enabled: true,
  evening_time: '22:00',
})

const hhmm = (t: string) => t.slice(0, 5)

export default function SettingsView() {
  const run = useAction()
  const toast = useToast()
  const support = pushSupport()
  const [settings, setSettings] = useState<Settings>(defaults)
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    run(async () => {
      const s = await db2.settings()
      if (s) setSettings({ ...s, morning_time: hhmm(s.morning_time), evening_time: hhmm(s.evening_time) })
    })
    currentSubscription().then((s) => setSubscribed(!!s)).catch(() => {})
  }, [run])

  async function persist(next: Settings) {
    setSettings(next)
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || next.timezone
    const ok = await run(() =>
      db2.saveSettings({
        timezone: tz,
        morning_enabled: next.morning_enabled,
        morning_time: next.morning_time,
        evening_enabled: next.evening_enabled,
        evening_time: next.evening_time,
      }),
    )
    if (ok) toast('Guardado')
  }

  async function turnOn() {
    setBusy(true)
    try {
      await enablePush()
      await persist(settings) // crea la fila de ajustes con tu zona horaria
      setSubscribed(true)
      toast('Notificaciones activadas en este dispositivo')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudieron activar', true)
    } finally {
      setBusy(false)
    }
  }

  async function turnOff() {
    setBusy(true)
    try {
      await disablePush()
      setSubscribed(false)
      toast('Notificaciones desactivadas en este dispositivo')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error', true)
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    try {
      const n = await sendTestPush()
      toast(n ? 'Prueba enviada. Debería llegarte en unos segundos.' : 'No hay dispositivos suscritos', !n)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error', true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">Configuración</div>
          <h1>Ajustes</h1>
        </div>
      </div>

      <section className="sec">
        <h2 className="sec-title">Notificaciones en este dispositivo</h2>
        {support === 'demo' && <p className="empty">No disponibles en modo demo.</p>}
        {support === 'unsupported' && <p className="empty">Este navegador no admite notificaciones push.</p>}
        {support === 'ios-not-installed' && (
          <p className="empty">
            En iPhone las notificaciones solo funcionan con la app instalada: en Safari, pulsa Compartir → <b>Añadir a pantalla de inicio</b> y ábrela desde el icono.
          </p>
        )}
        {support === 'ok' && (
          <div className="add">
            <p className="empty" style={{ margin: 0 }}>
              {subscribed ? '✓ Activadas. Recibirás los recordatorios aquí.' : 'Activa los avisos para recibir los recordatorios de mañana y noche.'}
            </p>
            <div className="add-row">
              {subscribed ? (
                <>
                  <button type="button" className="btn" onClick={test} disabled={busy}>
                    Enviar prueba
                  </button>
                  <button type="button" className="btn ghost" onClick={turnOff} disabled={busy}>
                    Desactivar
                  </button>
                </>
              ) : (
                <button type="button" className="btn" onClick={turnOn} disabled={busy}>
                  {busy ? 'Activando…' : 'Activar notificaciones'}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="sec">
        <h2 className="sec-title">Recordatorios</h2>
        <div className="setting-row">
          <label htmlFor="morning-on" className="setting-label">
            <b>☀️ Planifica tu día</b>
            <span>Te recuerda apuntar tus tareas y tu Top 3.</span>
          </label>
          <input id="morning-on" type="checkbox" className="switch" checked={settings.morning_enabled} onChange={(e) => persist({ ...settings, morning_enabled: e.target.checked })} />
        </div>
        <input id="morning-time" type="time" className="input time" value={settings.morning_time} disabled={!settings.morning_enabled} onChange={(e) => e.target.value && persist({ ...settings, morning_time: e.target.value })} aria-label="Hora del recordatorio de mañana" />
        <div className="setting-row" style={{ marginTop: 14 }}>
          <label htmlFor="evening-on" className="setting-label">
            <b>🌙 Evalúa tu día</b>
            <span>Solo si aún no has puntuado el día.</span>
          </label>
          <input id="evening-on" type="checkbox" className="switch" checked={settings.evening_enabled} onChange={(e) => persist({ ...settings, evening_enabled: e.target.checked })} />
        </div>
        <input id="evening-time" type="time" className="input time" value={settings.evening_time} disabled={!settings.evening_enabled} onChange={(e) => e.target.value && persist({ ...settings, evening_time: e.target.value })} aria-label="Hora del recordatorio de noche" />
        <p className="empty" style={{ fontSize: '0.78rem', marginTop: 10 }}>
          Zona horaria: {Intl.DateTimeFormat().resolvedOptions().timeZone}. Los avisos pueden llegar con hasta 15 minutos de margen.
        </p>
      </section>

      {!isDemo && (
        <section className="sec">
          <h2 className="sec-title">Cuenta</h2>
          <button type="button" className="btn ghost" onClick={() => supabase!.auth.signOut()}>
            Cerrar sesión
          </button>
        </section>
      )}
    </>
  )
}
