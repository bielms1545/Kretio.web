import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { addDays, parseDay, shortDate, toDay } from '../lib/dates'
import type { Goal, JournalEntry, Task } from '../lib/types'
import { useAction } from '../lib/ui'
import { useHabits } from '../lib/useHabits'
import { completion, currentStreak } from '../lib/habits'

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const fmt = (n: number | null, d = 1) => (n === null ? '–' : n.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d }))

export default function Stats() {
  const today = toDay()
  const run = useAction()
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const hab = useHabits(today)
  const activeHabits = hab.habits.filter((h) => !h.archived)

  useEffect(() => {
    run(async () => {
      const from = addDays(today, -90)
      const [e, t, g] = await Promise.all([db.entriesBetween(from, today), db.tasksBetween(from, today), db.goals()])
      setEntries(e)
      setTasks(t)
      setGoals(g)
    })
  }, [run, today])

  const byDay = new Map(entries.map((e) => [e.day, e]))
  const last = (n: number) => entries.filter((e) => e.day > addDays(today, -n))

  // KPIs últimos 7 días vs 7 anteriores
  const prod7 = avg(last(7).flatMap((e) => (e.productivity ? [e.productivity] : [])))
  const prodPrev = avg(
    entries.filter((e) => e.day <= addDays(today, -7) && e.day > addDays(today, -14)).flatMap((e) => (e.productivity ? [e.productivity] : [])),
  )
  const sleep7 = avg(last(7).flatMap((e) => (e.sleep_hours != null ? [Number(e.sleep_hours)] : [])))
  const t7 = tasks.filter((t) => t.day > addDays(today, -7))
  const taskPct = t7.length ? Math.round((t7.filter((t) => t.done).length / t7.length) * 100) : null

  // Racha: días seguidos con entrada (cuenta desde hoy, o desde ayer si hoy aún no has escrito)
  let streak = 0
  let cursor = byDay.has(today) ? today : addDays(today, -1)
  while (byDay.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }

  // Mapa de calor: 6 semanas, empezando en lunes
  const dow = (parseDay(today).getDay() + 6) % 7 // 0 = lunes
  const start = addDays(today, -(7 * 5 + dow))
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))

  // Gráfica de 14 días
  const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const W = 320
  const H = 130
  const padL = 18
  const padB = 18
  const bw = (W - padL) / 14
  const y = (v: number) => H - padB - (v / 10) * (H - padB - 8)

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">Tus KPIs personales</div>
          <h1>Estadísticas</h1>
        </div>
        <span className="pill">🔥 {streak} {streak === 1 ? 'día' : 'días'}</span>
      </div>

      <div className="kpis">
        <div className="kpi">
          <small>Productividad 7d</small>
          <b>{fmt(prod7)}</b>
          <span>
            {prod7 !== null && prodPrev !== null
              ? `${prod7 >= prodPrev ? '▲' : '▼'} ${fmt(Math.abs(prod7 - prodPrev))} vs semana anterior`
              : 'media sobre 10'}
          </span>
        </div>
        <div className="kpi">
          <small>Sueño medio 7d</small>
          <b>{sleep7 === null ? '–' : fmt(sleep7) + ' h'}</b>
          <span>horas por noche</span>
        </div>
        <div className="kpi">
          <small>Tareas hechas 7d</small>
          <b>{taskPct === null ? '–' : taskPct + '%'}</b>
          <span>
            {t7.filter((t) => t.done).length} de {t7.length}
          </span>
        </div>
        <div className="kpi">
          <small>Objetivos</small>
          <b>
            {goals.filter((g) => g.done).length}/{goals.length}
          </b>
          <span>cumplidos</span>
        </div>
      </div>

      <section className="sec">
        <h2 className="sec-title">Productividad · últimos 14 días</h2>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfica de productividad de los últimos 14 días">
          {[0, 5, 10].map((v) => (
            <g key={v}>
              <line x1={padL} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" />
              <text x={0} y={y(v) + 3}>{v}</text>
            </g>
          ))}
          {days14.map((d, i) => {
            const v = byDay.get(d)?.productivity
            const x = padL + i * bw + bw * 0.18
            return (
              <g key={d}>
                {v ? (
                  <rect x={x} y={y(v)} width={bw * 0.64} height={y(0) - y(v)} rx="3" fill={d === today ? 'var(--ok)' : 'var(--acc)'}>
                    <title>{`${shortDate(d)}: ${v}/10`}</title>
                  </rect>
                ) : (
                  <rect x={x} y={y(0) - 2} width={bw * 0.64} height="2" fill="var(--line)" />
                )}
                {i % 2 === 1 && (
                  <text x={x + bw * 0.32} y={H - 4} textAnchor="middle">
                    {parseDay(d).getDate()}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </section>

      {activeHabits.length > 0 && (
        <section className="sec">
          <h2 className="sec-title">
            Hábitos · últimos 30 días <span className="count">racha</span>
          </h2>
          <ul className="list">
            {activeHabits.map((h) => {
              const pct = completion(h, hab.index.get(h.id), today, 30)
              const streak = currentStreak(h, hab.index.get(h.id), today)
              return (
                <li key={h.id} className="item habit-stat">
                  <span aria-hidden="true">{h.emoji}</span>
                  <div className="item-body">
                    <div className="item-title">{h.title}</div>
                    <div className={'bar' + (pct === 100 ? ' full' : '')} style={{ marginTop: 6 }}>
                      <i style={{ width: (pct ?? 0) + '%' }} />
                    </div>
                  </div>
                  <span className="hs-pct">{pct === null ? '–' : pct + '%'}</span>
                  <span className="hs-streak">🔥{streak}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="sec">
        <h2 className="sec-title">Últimas 6 semanas</h2>
        <div className="heat-days">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="heat">
          {cells.map((d) => {
            const v = byDay.get(d)?.productivity
            const future = d > today
            return (
              <i
                key={d}
                title={future ? '' : `${shortDate(d)}: ${v ? v + '/10' : 'sin registro'}`}
                style={{
                  background: v ? `rgba(124,140,255,${0.15 + v * 0.085})` : undefined,
                  opacity: future ? 0.25 : 1,
                  outline: d === today ? '1.5px solid var(--ok)' : undefined,
                }}
              />
            )
          })}
        </div>
        <div className="heat-legend">
          <span>menos productivo</span>
          <span>más productivo</span>
        </div>
      </section>
    </>
  )
}
