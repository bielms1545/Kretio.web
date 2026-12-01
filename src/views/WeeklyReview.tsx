import { useCallback, useEffect, useRef, useState } from 'react'
import { db, db2 } from '../lib/db'
import { addDays, parseDay, toDay, weekLabel, weekStart } from '../lib/dates'
import { isScheduled, logIndex } from '../lib/habits'
import { WEEKDAYS, type Goal, type Habit, type HabitLog, type JournalEntry, type Task, type WeeklyReview as Review } from '../lib/types'
import { useAction } from '../lib/ui'
import { ChevronL, ChevronR } from '../icons'

const empty = (week_start: string): Review => ({ week_start, rating: null, wins: '', lessons: '', next_focus: '' })
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const fmt1 = (n: number | null) => (n === null ? '–' : n.toLocaleString('es-ES', { maximumFractionDigits: 1 }))

interface Summary {
  tasks: Task[]
  entries: JournalEntry[]
  habits: Habit[]
  logs: HabitLog[]
  goals: Goal[]
}

export default function WeeklyReview() {
  const today = toDay()
  const thisWeek = weekStart(today)
  const run = useAction()
  const [week, setWeek] = useState(thisWeek)
  const [review, setReview] = useState<Review>(empty(thisWeek))
  const [sum, setSum] = useState<Summary | null>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const dirty = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef(review)
  latest.current = review

  const end = addDays(week, 6)
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))

  useEffect(() => {
    let alive = true
    dirty.current = false
    setState('idle')
    setSum(null)
    run(async () => {
      const [r, tasks, entries, habits, logs, goals] = await Promise.all([
        db2.review(week),
        db.tasksBetween(week, end),
        db.entriesBetween(week, end),
        db2.habits(),
        db2.habitLogsBetween(week, end),
        db.goals(),
      ])
      if (!alive) return
      setReview(r ?? empty(week))
      setSum({ tasks, entries, habits, logs, goals })
    })
    return () => {
      alive = false
    }
  }, [week, end, run])

  const save = useCallback(async () => {
    if (!dirty.current) return
    dirty.current = false
    setState('saving')
    try {
      await db2.saveReview(latest.current)
      setState('saved')
    } catch {
      dirty.current = true
      setState('error')
    }
  }, [])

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

  function set<K extends keyof Review>(k: K, v: Review[K]) {
    setReview((r) => ({ ...r, [k]: v }))
    dirty.current = true
    setState('idle')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(save, 800)
  }

  async function go(next: string) {
    window.clearTimeout(timer.current)
    await save()
    setWeek(next)
  }

  // ── Resumen automático ──
  let stats: { label: string; value: string; note: string }[] = []
  const byDay = new Map(sum?.entries.map((e) => [e.day, e]) ?? [])
  if (sum) {
    const done = sum.tasks.filter((t) => t.done).length
    const prod = avg(sum.entries.flatMap((e) => (e.productivity ? [e.productivity] : [])))
    const sleep = avg(sum.entries.flatMap((e) => (e.sleep_hours != null ? [Number(e.sleep_hours)] : [])))
    const idx = logIndex(sum.logs)
    let hTotal = 0
    let hDone = 0
    for (const h of sum.habits.filter((x) => !x.archived)) {
      for (const d of days) {
        const hit = idx.get(h.id)?.has(d) ?? false
        if (!isScheduled(h, d) || (!hit && (d >= today || d < h.created_at.slice(0, 10)))) continue
        hTotal++
        if (hit) hDone++
      }
    }
    const goalsDone = sum.goals.filter((g) => g.done_at && g.done_at.slice(0, 10) >= week && g.done_at.slice(0, 10) <= end).length
    stats = [
      { label: 'Tareas', value: sum.tasks.length ? Math.round((done / sum.tasks.length) * 100) + '%' : '–', note: `${done} de ${sum.tasks.length}` },
      { label: 'Productividad', value: fmt1(prod), note: 'media sobre 10' },
      { label: 'Hábitos', value: hTotal ? Math.round((hDone / hTotal) * 100) + '%' : '–', note: `${hDone} de ${hTotal}` },
      { label: 'Sueño', value: sleep === null ? '–' : fmt1(sleep) + ' h', note: 'media por noche' },
      { label: 'Días escritos', value: `${sum.entries.length}/7`, note: 'en el diario' },
      { label: 'Objetivos', value: String(goalsDone), note: 'cumplidos' },
    ]
  }

  const label = { idle: '', saving: 'Guardando…', saved: 'Guardado ✓', error: 'Error al guardar' }[state]

  return (
    <>
      <div className="daynav">
        <button type="button" className="icon-btn" onClick={() => go(addDays(week, -7))} aria-label="Semana anterior">
          <ChevronL />
        </button>
        <div className="label">
          {week === thisWeek ? 'Esta semana · ' : ''}
          {weekLabel(week)}
        </div>
        <button type="button" className="icon-btn" onClick={() => go(addDays(week, 7))} disabled={week >= thisWeek} aria-label="Semana siguiente" style={week >= thisWeek ? { opacity: 0.3 } : undefined}>
          <ChevronR />
        </button>
      </div>

      <section className="sec">
        <h2 className="sec-title">
          Resumen de la semana <span className={'save-state' + (state === 'saved' ? ' ok' : state === 'error' ? ' err' : '')}>{label}</span>
        </h2>
        <div className="mini-kpis">
          {stats.map((s) => (
            <div key={s.label} className="mini-kpi">
              <small>{s.label}</small>
              <b>{s.value}</b>
              <span>{s.note}</span>
            </div>
          ))}
        </div>
        <div className="week-days">
          {days.map((d, i) => {
            const p = byDay.get(d)?.productivity
            return (
              <div key={d} className={'wd' + (d === today ? ' today' : '')}>
                <span>{WEEKDAYS[i]}</span>
                <b style={p ? { background: `rgba(124,140,255,${0.15 + p * 0.085})`, color: p >= 6 ? '#0d1020' : undefined } : undefined}>{p ?? '·'}</b>
                <small>{parseDay(d).getDate()}</small>
              </div>
            )
          })}
        </div>
      </section>

      <section className="sec diary-paper">
        <h2 className="sec-title">Revisión</h2>
        <span className="field-label">Nota de la semana</span>
        <div className="scale s10" role="radiogroup" aria-label="Nota de la semana del 1 al 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={review.rating === n} className={review.rating === n ? 'on' : ''} onClick={() => set('rating', review.rating === n ? null : n)}>
              {n}
            </button>
          ))}
        </div>
        <label className="q" htmlFor="wins" style={{ marginTop: 16, display: 'block' }}>
          ¿Qué ha ido bien esta semana?
        </label>
        <textarea id="wins" className="textarea" value={review.wins} onChange={(e) => set('wins', e.target.value)} rows={3} />
        <label className="q" htmlFor="lessons">¿Qué he aprendido? ¿Qué cambiaría?</label>
        <textarea id="lessons" className="textarea" value={review.lessons} onChange={(e) => set('lessons', e.target.value)} rows={3} />
        <label className="q" htmlFor="next_focus">Mi foco para la semana que viene</label>
        <textarea id="next_focus" className="textarea" value={review.next_focus} onChange={(e) => set('next_focus', e.target.value)} rows={3} placeholder="Las 3 cosas que harán que la semana sea un éxito…" />
      </section>
    </>
  )
}
