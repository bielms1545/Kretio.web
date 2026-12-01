import type { Goal, Task } from './types'

export interface GoalProgress {
  done: number
  total: number
  pct: number
}

/**
 * Progreso de un objetivo = sub-objetivos completados + tareas enlazadas completadas.
 * Si marcas el objetivo como cumplido, cuenta como 100% aunque queden cosas abiertas.
 */
export function goalProgress(goal: Goal, goals: Goal[], tasks: Task[]): GoalProgress {
  const children = goals.filter((g) => g.parent_id === goal.id)
  const linked = tasks.filter((t) => t.goal_id === goal.id)
  const total = children.length + linked.length
  const done = children.filter((g) => g.done).length + linked.filter((t) => t.done).length
  if (goal.done) return { done: total, total, pct: 100 }
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 }
}
