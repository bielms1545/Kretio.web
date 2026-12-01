import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { db } from '../lib/db'
import { goalProgress } from '../lib/goals'
import { HORIZONS, type Goal, type Horizon, type Task } from '../lib/types'
import { CheckBox, useAction } from '../lib/ui'
import { Trash } from '../icons'

const PARENT_OF: Record<Horizon, Horizon | null> = { life: null, year: 'life', month: 'year', week: 'month' }

export default function Goals() {
  const run = useAction()
  const [goals, setGoals] = useState<Goal[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [horizon, setHorizon] = useState<Horizon>('year')
  const [title, setTitle] = useState('')
  const [parentId, setParentId] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    await run(async () => {
      const [g, t] = await Promise.all([db.goals(), db.tasksWithGoal()])
      setGoals(g)
      setTasks(t)
    })
  }, [run])

  useEffect(() => {
    load()
  }, [load])

  const byId = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const list = goals.filter((g) => g.horizon === horizon).sort((a, b) => Number(a.done) - Number(b.done))
  const parentHorizon = PARENT_OF[horizon]
  // Se puede colgar de cualquier objetivo de un horizonte mayor
  const parentOptions = goals.filter(
    (g) => !g.done && HORIZONS.findIndex((h) => h.key === g.horizon) < HORIZONS.findIndex((h) => h.key === horizon),
  )
  const current = HORIZONS.find((h) => h.key === horizon)!

  async function add(e: FormEvent) {
    e.preventDefault()
    const clean = title.trim()
    if (!clean) return
    const g = await run(() => db.addGoal({ title: clean, horizon, parent_id: parentId || null }))
    if (g) {
      setGoals((xs) => [...xs, g])
      setTitle('')
    }
  }

  async function toggle(g: Goal) {
    setGoals((xs) => xs.map((x) => (x.id === g.id ? { ...g, done: !g.done } : x)))
    const saved = await run(() => db.updateGoal(g.id, { done: !g.done }))
    setGoals((xs) => xs.map((x) => (x.id === g.id ? (saved ?? g) : x)))
  }

  async function remove(g: Goal) {
    const ok = await run(() => db.deleteGoal(g.id).then(() => true))
    if (ok) {
      setGoals((xs) => xs.filter((x) => x.id !== g.id).map((x) => (x.parent_id === g.id ? { ...x, parent_id: null } : x)))
      setTasks((xs) => xs.filter((t) => t.goal_id !== g.id))
    }
  }

  const doneIn = (h: Horizon) => goals.filter((g) => g.horizon === h && g.done).length
  const totalIn = (h: Horizon) => goals.filter((g) => g.horizon === h).length

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">De la vida al día a día</div>
          <h1>Objetivos</h1>
        </div>
        <span className="pill">
          {goals.filter((g) => g.done).length}/{goals.length} cumplidos
        </span>
      </div>

      <div className="horizon-tabs" role="tablist">
        {HORIZONS.map((h) => (
          <button
            key={h.key}
            type="button"
            role="tab"
            aria-selected={h.key === horizon}
            className={'htab' + (h.key === horizon ? ' on' : '')}
            onClick={() => {
              setHorizon(h.key)
              setParentId('')
            }}
          >
            {h.label} <b>{doneIn(h.key)}/{totalIn(h.key)}</b>
          </button>
        ))}
      </div>

      <section className="sec">
        <h2 className="sec-title">
          {current.label} <span className="count">{list.filter((g) => g.done).length}/{list.length}</span>
        </h2>
        {list.length === 0 && <p className="empty">Todavía no hay objetivos aquí. Añade el primero abajo.</p>}
        <ul className="list">
          {list.map((g) => {
            const p = goalProgress(g, goals, tasks)
            const parent = g.parent_id ? byId.get(g.parent_id) : undefined
            const children = goals.filter((c) => c.parent_id === g.id)
            const linked = tasks.filter((t) => t.goal_id === g.id)
            const isOpen = open === g.id
            return (
              <li key={g.id} className={'item goal' + (g.done ? ' done' : '')}>
                <CheckBox on={g.done} onClick={() => toggle(g)} label={(g.done ? 'Reabrir: ' : 'Marcar cumplido: ') + g.title} />
                <div className="item-body">
                  <button
                    type="button"
                    className="item-title"
                    onClick={() => setOpen(isOpen ? null : g.id)}
                    style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', width: '100%' }}
                    aria-expanded={isOpen}
                  >
                    {g.title}
                  </button>
                  {parent && (
                    <div className="item-meta">
                      <span className="chip mut">↑ {parent.title}</span>
                    </div>
                  )}
                  <div className={'bar' + (p.pct === 100 ? ' full' : '')}>
                    <i style={{ width: p.pct + '%' }} />
                  </div>
                  <div className="goal-stats">
                    <span>
                      {p.total ? `${p.done}/${p.total} pasos` : 'Sin pasos: enlaza tareas o sub-objetivos'}
                    </span>
                    <span className={'pct' + (p.pct === 100 ? ' full' : '')}>{p.pct}%</span>
                  </div>
                  {isOpen && (children.length > 0 || linked.length > 0) && (
                    <ul className="goal-children">
                      {children.map((c) => (
                        <li key={c.id} className={c.done ? 'd' : ''}>
                          ◎ {c.title}
                        </li>
                      ))}
                      {linked.map((t) => (
                        <li key={t.id} className={t.done ? 'd' : ''}>
                          {t.done ? '✓' : '○'} {t.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button type="button" className="icon-btn" onClick={() => remove(g)} aria-label={'Borrar objetivo: ' + g.title}>
                  <Trash />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="sec">
        <h2 className="sec-title">Nuevo objetivo · {current.label.toLowerCase()}</h2>
        <form className="add" onSubmit={add}>
          <div className="add-row">
            <input
              id="new-goal"
              className="input"
              placeholder={horizon === 'life' ? 'Algo grande que quieres conseguir' : 'Objetivo concreto y medible'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={300}
            />
            <button className="btn" disabled={!title.trim()}>
              Añadir
            </button>
          </div>
          {parentHorizon && (
            <select id="new-goal-parent" className="select" value={parentId} onChange={(e) => setParentId(e.target.value)} aria-label="Forma parte de">
              <option value="">No forma parte de otro objetivo</option>
              {parentOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {HORIZONS.find((h) => h.key === g.horizon)!.short} · {g.title}
                </option>
              ))}
            </select>
          )}
        </form>
        <p className="empty" style={{ marginTop: 10, fontSize: '0.8rem' }}>
          El % sube al tachar las tareas enlazadas (desde «Hoy») y los sub-objetivos. Al marcarlo cumplido pasa a 100%.
        </p>
      </section>
    </>
  )
}
