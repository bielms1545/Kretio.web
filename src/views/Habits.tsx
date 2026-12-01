import { useState, type FormEvent } from 'react'
import { db2 } from '../lib/db'
import { addDays, parseDay, shortDate, toDay, weekday } from '../lib/dates'
import { bestStreak, completion, currentStreak, isScheduled } from '../lib/habits'
import { useHabits } from '../lib/useHabits'
import { WEEKDAYS, type Habit } from '../lib/types'
import { CheckBox, useAction } from '../lib/ui'
import { Trash } from '../icons'

const ALL = [0, 1, 2, 3, 4, 5, 6]
const WEEKDAYS_ONLY = [0, 1, 2, 3, 4]
const EMOJIS = ['✅', '📚', '💪', '🏃', '🧘', '💧', '📵', '✍️', '🥗', '😴', '🧠', '💰']

function daysLabel(days: number[]) {
  const s = [...days].sort().join(',')
  if (s === ALL.join(',')) return 'Todos los días'
  if (s === WEEKDAYS_ONLY.join(',')) return 'De lunes a viernes'
  if (s === '5,6') return 'Fines de semana'
  return [...days].sort().map((d) => WEEKDAYS[d]).join(' · ')
}

export default function Habits() {
  const today = toDay()
  const run = useAction()
  const { habits, setHabits, index, toggle, loaded, from } = useHabits(today)
  const [title, setTitle] = useState('')
  const [emoji, setEmoji] = useState('✅')
  const [days, setDays] = useState<number[]>(ALL)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const active = habits.filter((h) => !h.archived)
  const todays = active.filter((h) => isScheduled(h, today))
  const doneToday = todays.filter((h) => index.get(h.id)?.has(today)).length
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))

  async function add(e: FormEvent) {
    e.preventDefault()
    const clean = title.trim()
    if (!clean || !days.length) return
    const h = await run(() => db2.addHabit({ title: clean, emoji, days: [...days].sort() }))
    if (h) {
      setHabits((xs) => [...xs, h])
      setTitle('')
    }
  }

  async function remove(h: Habit) {
    const ok = await run(() => db2.deleteHabit(h.id).then(() => true))
    if (ok) setHabits((xs) => xs.filter((x) => x.id !== h.id))
    setConfirmDelete(null)
  }

  const toggleDay = (d: number) => setDays((xs) => (xs.includes(d) ? xs.filter((x) => x !== d) : [...xs, d]))

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">Lo que haces cada día</div>
          <h1>Hábitos</h1>
        </div>
        <span className="pill">
          {doneToday}/{todays.length} hoy
        </span>
      </div>

      <section className="sec">
        <h2 className="sec-title">
          Hoy · {WEEKDAYS[weekday(today)]} <span className="count">{doneToday}/{todays.length}</span>
        </h2>
        {loaded && todays.length === 0 && <p className="empty">Hoy no te toca ningún hábito. Crea uno abajo.</p>}
        <ul className="list">
          {todays.map((h) => {
            const done = index.get(h.id)?.has(today) ?? false
            const streak = currentStreak(h, index.get(h.id), today)
            return (
              <li key={h.id} className={'item habit-row' + (done ? ' done' : '')}>
                <CheckBox on={done} onClick={() => toggle(h, today)} label={(done ? 'Desmarcar: ' : 'Marcar hecho: ') + h.title} />
                <span className="habit-emoji" aria-hidden="true">{h.emoji}</span>
                <div className="item-body">
                  <div className="item-title">{h.title}</div>
                </div>
                <span className={'streak' + (streak ? ' on' : '')} title="Racha actual">
                  🔥 {streak}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="sec">
        <h2 className="sec-title">
          Últimos 14 días <span className="count">toca para corregir</span>
        </h2>
        {loaded && active.length === 0 && <p className="empty">Aún no tienes hábitos.</p>}
        <ul className="list">
          {active.map((h) => {
            const done = index.get(h.id)
            const streak = currentStreak(h, done, today)
            const best = bestStreak(h, done, from, today)
            const pct = completion(h, done, today, 30)
            return (
              <li key={h.id} className="item habit-card">
                <div className="item-body">
                  <div className="habit-head">
                    <span className="item-title">
                      <span aria-hidden="true">{h.emoji}</span> {h.title}
                    </span>
                    {confirmDelete === h.id ? (
                      <span className="confirm">
                        <button type="button" className="btn small danger" onClick={() => remove(h)}>
                          Borrar
                        </button>
                        <button type="button" className="btn ghost small" onClick={() => setConfirmDelete(null)}>
                          No
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="icon-btn" onClick={() => setConfirmDelete(h.id)} aria-label={'Borrar hábito: ' + h.title}>
                        <Trash />
                      </button>
                    )}
                  </div>
                  <div className="dots14">
                    {last14.map((d) => {
                      const sched = isScheduled(h, d)
                      const hit = done?.has(d) ?? false
                      return (
                        <button
                          key={d}
                          type="button"
                          className={'dot' + (hit ? ' hit' : '') + (sched ? '' : ' off') + (d === today ? ' today' : '')}
                          onClick={() => toggle(h, d)}
                          aria-label={`${shortDate(d)}: ${hit ? 'hecho' : sched ? 'no hecho' : 'no tocaba'}`}
                          aria-pressed={hit}
                        >
                          <span>{parseDay(d).getDate()}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="habit-stats">
                    <span>🔥 {streak} actual</span>
                    <span>🏆 {best} mejor</span>
                    <span>{pct === null ? '–' : pct + '%'} en 30 días</span>
                    <span className="mut">{daysLabel(h.days)}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="sec">
        <h2 className="sec-title">Nuevo hábito</h2>
        <form className="add" onSubmit={add}>
          <div className="emoji-pick" role="radiogroup" aria-label="Icono">
            {EMOJIS.map((e) => (
              <button key={e} type="button" role="radio" aria-checked={emoji === e} className={emoji === e ? 'on' : ''} onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
          <div className="add-row">
            <input id="new-habit" className="input" placeholder="Ej. Leer 20 minutos" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            <button className="btn" disabled={!title.trim() || !days.length}>
              Añadir
            </button>
          </div>
          <div className="weekday-pick" aria-label="Días">
            {WEEKDAYS.map((w, i) => (
              <button key={i} type="button" className={days.includes(i) ? 'on' : ''} onClick={() => toggleDay(i)} aria-pressed={days.includes(i)}>
                {w}
              </button>
            ))}
          </div>
          <div className="add-row presets">
            <button type="button" className="btn ghost small" onClick={() => setDays(ALL)}>
              Todos los días
            </button>
            <button type="button" className="btn ghost small" onClick={() => setDays(WEEKDAYS_ONLY)}>
              L a V
            </button>
            <button type="button" className="btn ghost small" onClick={() => setDays([5, 6])}>
              Finde
            </button>
          </div>
        </form>
      </section>
    </>
  )
}
