import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../lib/db'
import { addDays, longDate, shortDate, toDay } from '../lib/dates'
import type { JournalEntry } from '../lib/types'
import { useAction } from '../lib/ui'
import { ChevronL, ChevronR } from '../icons'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']
const ENERGY = ['😴', '🥱', '🙂', '💪', '⚡']

const empty = (day: string): JournalEntry => ({
  day,
  productivity: null,
  mood: null,
  energy: null,
  sleep_hours: null,
  went_well: '',
  improve: '',
  grateful: '',
  notes: '',
})

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function Journal() {
  const today = toDay()
  const run = useAction()
  const [day, setDay] = useState(today)
  const [entry, setEntry] = useState<JournalEntry>(empty(today))
  const [history, setHistory] = useState<JournalEntry[]>([])
  const [state, setState] = useState<SaveState>('idle')
  const dirty = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef(entry)
  latest.current = entry

  const loadHistory = useCallback(async () => {
    const h = await run(() => db.entriesBetween(addDays(today, -60), today))
    if (h) setHistory(h)
  }, [run, today])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  useEffect(() => {
    let alive = true
    dirty.current = false
    setState('idle')
    run(() => db.entry(day)).then((e) => {
      if (alive) setEntry(e ?? empty(day))
    })
    return () => {
      alive = false
    }
  }, [day, run])

  const save = useCallback(async () => {
    if (!dirty.current) return
    dirty.current = false
    setState('saving')
    try {
      const saved = await db.saveEntry(latest.current)
      setState('saved')
      setHistory((h) => [saved, ...h.filter((x) => x.day !== saved.day)].sort((a, b) => b.day.localeCompare(a.day)))
    } catch {
      dirty.current = true
      setState('error')
    }
  }, [])

  // Guardado automático 800 ms después de dejar de escribir, y al salir
  useEffect(() => {
    const flush = () => {
      window.clearTimeout(timer.current)
      save()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', flush)
      flush()
    }
  }, [save])

  function set<K extends keyof JournalEntry>(k: K, v: JournalEntry[K]) {
    setEntry((e) => ({ ...e, [k]: v }))
    dirty.current = true
    setState('idle')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(save, 800)
  }

  async function changeDay(next: string) {
    window.clearTimeout(timer.current)
    await save()
    setDay(next)
    window.scrollTo({ top: 0 })
  }

  const stateLabel = { idle: '', saving: 'Guardando…', saved: 'Guardado ✓', error: 'Error al guardar · reintenta' }[state]

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">Reflexión del día</div>
          <h1>Diario</h1>
        </div>
        <span className={'save-state' + (state === 'saved' ? ' ok' : state === 'error' ? ' err' : '')} aria-live="polite">
          {state === 'error' ? (
            <button type="button" className="btn ghost small" onClick={() => { dirty.current = true; save() }}>
              {stateLabel}
            </button>
          ) : (
            stateLabel
          )}
        </span>
      </div>

      <div className="daynav">
        <button type="button" className="icon-btn" onClick={() => changeDay(addDays(day, -1))} aria-label="Día anterior">
          <ChevronL />
        </button>
        <div className="label">{day === today ? 'Hoy · ' + longDate(day) : longDate(day)}</div>
        <button type="button" className="icon-btn" onClick={() => changeDay(addDays(day, 1))} disabled={day >= today} aria-label="Día siguiente" style={day >= today ? { opacity: 0.3 } : undefined}>
          <ChevronR />
        </button>
      </div>

      <section className="sec">
        <h2 className="sec-title">Evaluación</h2>
        <span className="field-label">Productividad</span>
        <div className="scale s10" role="radiogroup" aria-label="Productividad del 1 al 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={entry.productivity === n} className={entry.productivity === n ? 'on' : ''} onClick={() => set('productivity', entry.productivity === n ? null : n)}>
              {n}
            </button>
          ))}
        </div>
        <span className="field-label">Estado de ánimo</span>
        <div className="scale s5 emoji" role="radiogroup" aria-label="Estado de ánimo">
          {MOODS.map((m, i) => (
            <button key={i} type="button" role="radio" aria-checked={entry.mood === i + 1} className={entry.mood === i + 1 ? 'on' : ''} onClick={() => set('mood', entry.mood === i + 1 ? null : i + 1)}>
              {m}
            </button>
          ))}
        </div>
        <span className="field-label">Energía</span>
        <div className="scale s5 emoji" role="radiogroup" aria-label="Energía del 1 al 5">
          {ENERGY.map((m, i) => (
            <button key={i} type="button" role="radio" aria-checked={entry.energy === i + 1} className={entry.energy === i + 1 ? 'on' : ''} onClick={() => set('energy', entry.energy === i + 1 ? null : i + 1)}>
              {m}
            </button>
          ))}
        </div>
        <label className="field-label" htmlFor="sleep">
          Horas de sueño
        </label>
        <input
          id="sleep"
          className="input"
          type="number"
          inputMode="decimal"
          min={0}
          max={24}
          step={0.5}
          placeholder="7.5"
          value={entry.sleep_hours ?? ''}
          onChange={(e) => {
            const v = e.target.value === '' ? null : Math.min(24, Math.max(0, Number(e.target.value)))
            set('sleep_hours', v)
          }}
          style={{ maxWidth: 120 }}
        />
      </section>

      <section className="sec diary-paper">
        <h2 className="sec-title">Querido diario</h2>
        <label className="q" htmlFor="went_well">¿Qué ha salido bien hoy?</label>
        <textarea id="went_well" className="textarea" value={entry.went_well} onChange={(e) => set('went_well', e.target.value)} rows={2} />
        <label className="q" htmlFor="improve">¿Qué mejorarías?</label>
        <textarea id="improve" className="textarea" value={entry.improve} onChange={(e) => set('improve', e.target.value)} rows={2} />
        <label className="q" htmlFor="grateful">Hoy estoy agradecido por…</label>
        <textarea id="grateful" className="textarea" value={entry.grateful} onChange={(e) => set('grateful', e.target.value)} rows={2} />
        <label className="q" htmlFor="notes">Escribe lo que quieras</label>
        <textarea id="notes" className="textarea free" value={entry.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Cómo ha ido el día, qué has pensado, qué ha pasado…" />
      </section>

      <section className="sec">
        <h2 className="sec-title">
          Entradas anteriores <span className="count">{history.length}</span>
        </h2>
        {history.length === 0 && <p className="empty">Aquí aparecerán tus días escritos.</p>}
        <ul className="list history">
          {history.slice(0, 30).map((h) => (
            <li key={h.day} className="item" onClick={() => changeDay(h.day)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && changeDay(h.day)}>
              <span className="score">{h.productivity ?? '–'}</span>
              <div className="item-body">
                <div className="day">
                  {shortDate(h.day)} {h.mood ? MOODS[h.mood - 1] : ''}
                </div>
                <div className="snippet">{h.notes || h.went_well || h.grateful || 'Sin texto'}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
