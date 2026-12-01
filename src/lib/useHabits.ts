import { useCallback, useEffect, useMemo, useState } from 'react'
import { db2 } from './db'
import { addDays } from './dates'
import { logIndex } from './habits'
import type { Habit, HabitLog } from './types'
import { useAction } from './ui'

export const HISTORY_DAYS = 120

/** Carga hábitos + registros recientes y expone acciones con respuesta inmediata. */
export function useHabits(today: string) {
  const run = useAction()
  const [habits, setHabits] = useState<Habit[]>([])
  const [logs, setLogs] = useState<HabitLog[]>([])
  const [loaded, setLoaded] = useState(false)
  const from = addDays(today, -HISTORY_DAYS)

  const load = useCallback(async () => {
    await run(async () => {
      const [h, l] = await Promise.all([db2.habits(), db2.habitLogsBetween(from, today)])
      setHabits(h)
      setLogs(l)
    })
    setLoaded(true)
  }, [run, from, today])

  useEffect(() => {
    load()
  }, [load])

  const index = useMemo(() => logIndex(logs), [logs])

  const toggle = useCallback(
    async (h: Habit, day: string) => {
      const existing = index.get(h.id)?.get(day)
      if (existing) {
        setLogs((xs) => xs.filter((x) => x.id !== existing.id))
        const ok = await run(() => db2.unlogHabit(existing.id).then(() => true))
        if (!ok) setLogs((xs) => [...xs, existing])
      } else {
        const temp: HabitLog = { id: 'tmp-' + h.id + day, habit_id: h.id, day }
        setLogs((xs) => [...xs, temp])
        const saved = await run(() => db2.logHabit(h.id, day))
        setLogs((xs) => (saved ? xs.map((x) => (x.id === temp.id ? saved : x)) : xs.filter((x) => x.id !== temp.id)))
      }
    },
    [index, run],
  )

  return { habits, setHabits, logs, index, toggle, loaded, from, reload: load }
}
