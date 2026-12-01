import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { db } from '../lib/db'
import { addDays, greeting, longDate, shortDate, toDay } from '../lib/dates'
import { HORIZONS, type Goal, type Quote, type Task } from '../lib/types'
import { CheckBox, Progress, useAction } from '../lib/ui'
import { Arrow, IcSettings, Star, Trash, X } from '../icons'
import { useHabits } from '../lib/useHabits'
import { currentStreak, isScheduled } from '../lib/habits'

const MAX_TOP = 3

export default function Today({ goTo }: { goTo: (tab: string) => void }) {
  const today = toDay()
  const run = useAction()
  const [tasks, setTasks] = useState<Task[]>([])
  const [carry, setCarry] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [quote, setQuote] = useState<Quote | null>(null)
  const [loaded, setLoaded] = useState(false)

  const [title, setTitle] = useState('')
  const [isTop, setIsTop] = useState(false)
  const [goalId, setGoalId] = useState('')
  const hab = useHabits(today)
  const todaysHabits = hab.habits.filter((h) => !h.archived && isScheduled(h, today))
  const habitsDone = todaysHabits.filter((h) => hab.index.get(h.id)?.has(today)).length

  const load = useCallback(async () => {
    await run(async () => {
      const [t, old, g, q] = await Promise.all([
        db.tasksForDay(today),
        db.tasksBetween(addDays(today, -14), addDays(today, -1)),
        db.goals(),
        db.pinnedQuote(),
      ])
      setTasks(t)
      setCarry(old.filter((x) => !x.done).sort((a, b) => b.day.localeCompare(a.day)))
      setGoals(g)
      setQuote(q)
    })
    setLoaded(true)
  }, [run, today])

  useEffect(() => {
    load()
  }, [load])

  const top = tasks.filter((t) => t.is_top)
  const rest = tasks.filter((t) => !t.is_top)
  const doneCount = tasks.filter((t) => t.done).length
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const openGoals = goals.filter((g) => !g.done)

  const replace = (t: Task) => setTasks((xs) => xs.map((x) => (x.id === t.id ? t : x)))

  async function add(e: FormEvent) {
    e.preventDefault()
    const clean = title.trim()
    if (!clean) return
    const t = await run(() =>
      db.addTask({ title: clean, day: today, is_top: isTop && top.length < MAX_TOP, goal_id: goalId || null }),
    )
    if (t) {
      setTasks((xs) => [...xs, t])
      setTitle('')
      setIsTop(false)
    }
  }

  async function toggle(t: Task) {
    replace({ ...t, done: !t.done }) // respuesta inmediata
    const saved = await run(() => db.updateTask(t.id, { done: !t.done }))
    replace(saved ?? t)
  }

  async function toggleTop(t: Task) {
    if (!t.is_top && top.length >= MAX_TOP) return
    const saved = await run(() => db.updateTask(t.id, { is_top: !t.is_top }))
    if (saved) replace(saved)
  }

  async function remove(t: Task) {
    const ok = await run(() => db.deleteTask(t.id).then(() => true))
    if (ok) setTasks((xs) => xs.filter((x) => x.id !== t.id))
  }

  async function bringToday(t: Task) {
    const saved = await run(() => db.updateTask(t.id, { day: today, is_top: false }))
    if (saved) {
      setCarry((xs) => xs.filter((x) => x.id !== t.id))
      setTasks((xs) => [...xs, saved])
    }
  }

  async function discard(t: Task) {
    const ok = await run(() => db.deleteTask(t.id).then(() => true))
    if (ok) setCarry((xs) => xs.filter((x) => x.id !== t.id))
  }

  async function bringAll() {
    for (const t of carry) await bringToday(t)
  }

  const renderTask = (t: Task) => {
    const g = t.goal_id ? goalById.get(t.goal_id) : undefined
    const topBlocked = !t.is_top && top.length >= MAX_TOP
    return (
      <li key={t.id} className={'item' + (t.done ? ' done' : '')}>
        <CheckBox on={t.done} onClick={() => toggle(t)} label={(t.done ? 'Desmarcar: ' : 'Tachar: ') + t.title} />
        <div className="item-body">
          <div className="item-title">{t.title}</div>
          {g && (
            <div className="item-meta">
              <span className="chip">◎ {g.title}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          className={'icon-btn' + (t.is_top ? ' star-on' : '')}
          onClick={() => toggleTop(t)}
          disabled={topBlocked}
          title={topBlocked ? 'Ya tienes 3 tareas en el Top' : t.is_top ? 'Quitar del Top 3' : 'Mover al Top 3'}
          aria-label={t.is_top ? 'Quitar del Top 3' : 'Mover al Top 3'}
          style={topBlocked ? { opacity: 0.3 } : undefined}
        >
          <Star filled={t.is_top} />
        </button>
        <button type="button" className="icon-btn" onClick={() => remove(t)} aria-label={'Borrar: ' + t.title}>
          <Trash />
        </button>
      </li>
    )
  }

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">{longDate(today)}</div>
          <h1>{greeting()}.</h1>
        </div>
        <div className="head-actions">
          <span className="pill">
            {doneCount}/{tasks.length} hechas
          </span>
          <button type="button" className="icon-btn" onClick={() => goTo('ajustes')} aria-label="Ajustes" title="Ajustes">
            <IcSettings />
          </button>
        </div>
      </div>

      {/* Frase fijada */}
      {quote ? (
        <button type="button" className="quote-card" onClick={() => goTo('frases')} style={{ width: '100%', textAlign: 'left', color: 'inherit', font: 'inherit' }}>
          <p>“{quote.text}”</p>
          {quote.author && <small>— {quote.author}</small>}
        </button>
      ) : (
        loaded && (
          <button type="button" className="quote-card empty-q" onClick={() => goTo('frases')} style={{ width: '100%', textAlign: 'left', font: 'inherit' }}>
            <p>Aún no tienes una frase fijada. Toca aquí para elegir la que quieres ver cada día.</p>
          </button>
        )
      )}

      {/* Pendientes de días anteriores */}
      {carry.length > 0 && (
        <div className="carry">
          <div className="sec-title" style={{ color: 'var(--warn)' }}>
            Pendientes de días anteriores <span className="count">{carry.length}</span>
          </div>
          <ul className="list">
            {carry.slice(0, 6).map((t) => (
              <li key={t.id} className="item">
                <div className="item-body">
                  <div className="item-title">{t.title}</div>
                  <div className="when">{shortDate(t.day)}</div>
                </div>
                <div className="carry-actions">
                  <button type="button" className="icon-btn" onClick={() => bringToday(t)} aria-label={'Pasar a hoy: ' + t.title} title="Pasar a hoy">
                    <Arrow />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => discard(t)} aria-label={'Descartar: ' + t.title} title="Descartar">
                    <X />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {carry.length > 1 && (
            <button type="button" className="btn ghost small" onClick={bringAll} style={{ marginTop: 6 }}>
              Pasar todas a hoy
            </button>
          )}
        </div>
      )}

      <Progress done={doneCount} total={tasks.length} />

      {/* Top 3 */}
      <section className="sec">
        <h2 className="sec-title">
          Top 3 · lo que de verdad importa <span className="count">{top.filter((t) => t.done).length}/{top.length}</span>
        </h2>
        {top.length ? <ul className="list">{top.map(renderTask)}</ul> : <p className="empty">Marca con ★ hasta 3 tareas clave del día.</p>}
      </section>

      {/* Hábitos de hoy */}
      {todaysHabits.length > 0 && (
        <section className="sec">
          <h2 className="sec-title">
            Hábitos de hoy <span className="count">{habitsDone}/{todaysHabits.length}</span>
          </h2>
          <div className="habit-chips">
            {todaysHabits.map((h) => {
              const done = hab.index.get(h.id)?.has(today) ?? false
              const streak = currentStreak(h, hab.index.get(h.id), today)
              return (
                <button key={h.id} type="button" className={'habit-chip' + (done ? ' on' : '')} onClick={() => hab.toggle(h, today)} aria-pressed={done}>
                  <span aria-hidden="true">{h.emoji}</span>
                  <span className="hc-title">{h.title}</span>
                  {streak > 0 && <span className="hc-streak">🔥{streak}</span>}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Resto */}
      <section className="sec">
        <h2 className="sec-title">
          Resto del día <span className="count">{rest.filter((t) => t.done).length}/{rest.length}</span>
        </h2>
        {rest.length ? <ul className="list">{rest.map(renderTask)}</ul> : <p className="empty">Nada más por ahora.</p>}
      </section>

      {/* Añadir */}
      <section className="sec">
        <h2 className="sec-title">Nueva tarea</h2>
        <form className="add" onSubmit={add}>
          <div className="add-row">
            <input
              id="new-task"
              className="input"
              placeholder="¿Qué tienes que hacer hoy?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={300}
              enterKeyHint="done"
            />
            <button className="btn" disabled={!title.trim()}>
              Añadir
            </button>
          </div>
          <div className="add-row">
            <select id="new-task-goal" className="select" value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Objetivo">
              <option value="">Sin objetivo</option>
              {HORIZONS.map((h) => {
                const list = openGoals.filter((g) => g.horizon === h.key)
                return list.length ? (
                  <optgroup key={h.key} label={h.label}>
                    {list.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null
              })}
            </select>
            <button
              type="button"
              className={'toggle' + (isTop ? ' on' : '')}
              onClick={() => setIsTop((v) => !v)}
              disabled={top.length >= MAX_TOP}
              aria-pressed={isTop}
              title={top.length >= MAX_TOP ? 'Ya tienes 3 tareas en el Top' : 'Añadir al Top 3'}
            >
              <Star filled={isTop} /> Top
            </button>
          </div>
        </form>
      </section>
    </>
  )
}
