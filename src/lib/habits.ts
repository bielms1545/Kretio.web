import { addDays, weekday } from './dates'
import type { Habit, HabitLog } from './types'

export const isScheduled = (h: Habit, day: string) => h.days.includes(weekday(day))

/** Set de días (YYYY-MM-DD) en que se cumplió cada hábito */
export function logIndex(logs: HabitLog[]) {
  const map = new Map<string, Map<string, HabitLog>>()
  for (const l of logs) {
    if (!map.has(l.habit_id)) map.set(l.habit_id, new Map())
    map.get(l.habit_id)!.set(l.day, l)
  }
  return map
}

/**
 * Racha actual: días programados seguidos cumplidos, contando hacia atrás.
 * Hoy no rompe la racha si aún no lo has marcado. Los días no programados se saltan.
 */
export function currentStreak(h: Habit, done: Map<string, HabitLog> | undefined, today: string, maxDays = 400) {
  let streak = 0
  for (let i = 0; i < maxDays; i++) {
    const d = addDays(today, -i)
    if (!isScheduled(h, d)) continue
    if (done?.has(d)) streak++
    else if (i === 0) continue
    else break
  }
  return streak
}

/** Mejor racha dentro del periodo cargado */
export function bestStreak(h: Habit, done: Map<string, HabitLog> | undefined, from: string, today: string) {
  let best = 0
  let run = 0
  for (let d = from; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue
    if (done?.has(d)) best = Math.max(best, ++run)
    else if (d !== today) run = 0
  }
  return best
}

/** % de cumplimiento en los últimos `n` días programados (hoy solo cuenta si ya está marcado) */
export function completion(h: Habit, done: Map<string, HabitLog> | undefined, today: string, n: number) {
  const created = h.created_at.slice(0, 10)
  let total = 0
  let hit = 0
  for (let i = 0; i < n; i++) {
    const d = addDays(today, -i)
    const isDone = done?.has(d) ?? false
    if (!isScheduled(h, d)) continue
    if (d < created && !isDone) continue
    if (i === 0 && !isDone) continue
    total++
    if (isDone) hit++
  }
  return total ? Math.round((hit / total) * 100) : null
}
