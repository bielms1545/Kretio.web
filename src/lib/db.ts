import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { addDays as addDaysLocal } from './dates'
import type { Goal, Habit, HabitLog, JournalEntry, Quote, Settings, Task, WeeklyReview } from './types'

/**
 * Capa de datos. Dos backends con la misma interfaz:
 *  - Supabase (cuando hay VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY)
 *  - Modo demo en localStorage (sin configurar nada, para probar la app)
 */

type Table =
  | 'tasks'
  | 'goals'
  | 'journal_entries'
  | 'quotes'
  | 'habits'
  | 'habit_logs'
  | 'weekly_reviews'
  | 'settings'
  | 'push_subscriptions'
type Row = Record<string, unknown> & { id?: string }
type Filter =
  | { op: 'eq'; col: string; val: unknown }
  | { op: 'gte' | 'lte'; col: string; val: string }
  | { op: 'notnull'; col: string }

interface Backend {
  select<T>(table: Table, filters?: Filter[]): Promise<T[]>
  insert<T>(table: Table, row: Row): Promise<T>
  update<T>(table: Table, id: string, patch: Row): Promise<T>
  remove(table: Table, id: string): Promise<void>
  /** Inserta o actualiza usando las columnas únicas indicadas (además de user_id en Supabase) */
  upsert<T>(table: Table, row: Row, conflict: string[]): Promise<T>
}

// ───────────────────────── Supabase ─────────────────────────
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null

export const isDemo = !supabase

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

// Nombre real de cada tabla en Postgres (prefijo diary_ para convivir con otras apps)
const TABLE: Record<Table, string> = {
  tasks: 'diary_tasks',
  goals: 'diary_goals',
  journal_entries: 'diary_journal_entries',
  quotes: 'diary_quotes',
  habits: 'diary_habits',
  habit_logs: 'diary_habit_logs',
  weekly_reviews: 'diary_weekly_reviews',
  settings: 'diary_settings',
  push_subscriptions: 'diary_push_subscriptions',
}

const supabaseBackend = (sb: SupabaseClient): Backend => ({
  async select<T>(table: Table, filters: Filter[] = []) {
    let q = sb.from(TABLE[table]).select('*')
    for (const f of filters) {
      if (f.op === 'eq') q = q.eq(f.col, f.val)
      else if (f.op === 'gte') q = q.gte(f.col, f.val)
      else if (f.op === 'lte') q = q.lte(f.col, f.val)
      else q = q.not(f.col, 'is', null)
    }
    return check(await q) as T[]
  },
  async insert<T>(table: Table, row: Row) {
    return check(await sb.from(TABLE[table]).insert(row).select().single()) as T
  },
  async update<T>(table: Table, id: string, patch: Row) {
    return check(await sb.from(TABLE[table]).update(patch).eq('id', id).select().single()) as T
  },
  async remove(table: Table, id: string) {
    check(await sb.from(TABLE[table]).delete().eq('id', id))
  },
  async upsert<T>(table: Table, row: Row, conflict: string[]) {
    return check(
      await sb.from(TABLE[table]).upsert(row, { onConflict: conflict.join(',') }).select().single(),
    ) as T
  },
})

// ───────────────────────── Demo (localStorage) ─────────────────────────
const LS_KEY = 'diario-demo-v1'
type Store = Record<Table, Row[]>

const emptyStore = (): Store => ({
  tasks: [],
  goals: [],
  journal_entries: [],
  quotes: [],
  habits: [],
  habit_logs: [],
  weekly_reviews: [],
  settings: [],
  push_subscriptions: [],
})

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return { ...emptyStore(), ...(JSON.parse(raw) as Partial<Store>) }
  } catch {
    /* almacenamiento no disponible: se usa memoria */
  }
  return emptyStore()
}
let store = loadStore()
function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(store))
  } catch {
    /* ignorar */
  }
}
const uid = () => crypto.randomUUID()
const matches = (r: Row, f: Filter) => {
  const v = r[f.col]
  if (f.op === 'eq') return v === f.val
  if (f.op === 'notnull') return v !== null && v !== undefined
  if (f.op === 'gte') return String(v) >= f.val
  return String(v) <= f.val
}

const localBackend: Backend = {
  async select<T>(table: Table, filters: Filter[] = []) {
    return store[table].filter((r) => filters.every((f) => matches(r, f))).map((r) => ({ ...r })) as T[]
  },
  async insert<T>(table: Table, row: Row) {
    const now = new Date().toISOString()
    const full = { id: uid(), created_at: now, ...row }
    store[table].push(full)
    save()
    return { ...full } as T
  },
  async update<T>(table: Table, id: string, patch: Row) {
    const r = store[table].find((x) => x.id === id)
    if (!r) throw new Error('No encontrado')
    Object.assign(r, patch)
    save()
    return { ...r } as T
  },
  async remove(table: Table, id: string) {
    store[table] = store[table].filter((x) => x.id !== id)
    save()
  },
  async upsert<T>(table: Table, row: Row, conflict: string[]) {
    const r = store[table].find((x) => conflict.every((c) => c === 'user_id' || x[c] === row[c]))
    if (r) {
      Object.assign(r, row)
      save()
      return { ...r } as T
    }
    return this.insert<T>(table, row)
  },
}

const be: Backend = supabase ? supabaseBackend(supabase) : localBackend

// ───────────────────────── API de la app ─────────────────────────
const byPosition = (a: Task, b: Task) => Number(b.is_top) - Number(a.is_top) || a.position - b.position

export const db = {
  // Tareas
  async tasksForDay(day: string) {
    return (await be.select<Task>('tasks', [{ op: 'eq', col: 'day', val: day }])).sort(byPosition)
  },
  async tasksBetween(from: string, to: string) {
    return be.select<Task>('tasks', [
      { op: 'gte', col: 'day', val: from },
      { op: 'lte', col: 'day', val: to },
    ])
  },
  async tasksWithGoal() {
    return be.select<Task>('tasks', [{ op: 'notnull', col: 'goal_id' }])
  },
  addTask(t: Pick<Task, 'title' | 'day' | 'is_top' | 'goal_id'>) {
    return be.insert<Task>('tasks', { ...t, done: false, done_at: null, position: Date.now() / 1000 })
  },
  updateTask(id: string, patch: Partial<Task>) {
    if ('done' in patch) patch.done_at = patch.done ? new Date().toISOString() : null
    return be.update<Task>('tasks', id, patch)
  },
  deleteTask: (id: string) => be.remove('tasks', id),

  // Objetivos
  async goals() {
    return (await be.select<Goal>('goals')).sort((a, b) => a.created_at.localeCompare(b.created_at))
  },
  addGoal: (g: Pick<Goal, 'title' | 'horizon' | 'parent_id'>) =>
    be.insert<Goal>('goals', { ...g, done: false, done_at: null }),
  updateGoal(id: string, patch: Partial<Goal>) {
    if ('done' in patch) patch.done_at = patch.done ? new Date().toISOString() : null
    return be.update<Goal>('goals', id, patch)
  },
  deleteGoal: (id: string) => be.remove('goals', id),

  // Diario
  async entry(day: string) {
    const rows = await be.select<JournalEntry>('journal_entries', [{ op: 'eq', col: 'day', val: day }])
    return rows[0] ?? null
  },
  async entriesBetween(from: string, to: string) {
    return (
      await be.select<JournalEntry>('journal_entries', [
        { op: 'gte', col: 'day', val: from },
        { op: 'lte', col: 'day', val: to },
      ])
    ).sort((a, b) => b.day.localeCompare(a.day))
  },
  saveEntry(e: JournalEntry) {
    const { id: _id, ...rest } = e
    return be.upsert<JournalEntry>('journal_entries', { ...rest, updated_at: new Date().toISOString() }, ['user_id', 'day'])
  },

  // Frases
  async quotes() {
    return (await be.select<Quote>('quotes')).sort((a, b) => b.created_at.localeCompare(a.created_at))
  },
  async pinnedQuote() {
    return (await be.select<Quote>('quotes', [{ op: 'eq', col: 'pinned', val: true }]))[0] ?? null
  },
  addQuote: (q: Pick<Quote, 'text' | 'author'>) => be.insert<Quote>('quotes', { ...q, pinned: false }),
  updateQuote: (id: string, patch: Partial<Quote>) => be.update<Quote>('quotes', id, patch),
  deleteQuote: (id: string) => be.remove('quotes', id),
  /** Fija una frase (solo puede haber una). Pasa null para no fijar ninguna. */
  async pinQuote(id: string | null) {
    const current = await be.select<Quote>('quotes', [{ op: 'eq', col: 'pinned', val: true }])
    for (const q of current) if (q.id !== id) await be.update('quotes', q.id, { pinned: false })
    if (id) await be.update('quotes', id, { pinned: true })
  },
}

// ───────── v2: hábitos, revisión semanal, ajustes, push ─────────
export const db2 = {
  async habits() {
    return (await be.select<Habit>('habits')).sort((a, b) => a.created_at.localeCompare(b.created_at))
  },
  addHabit: (h: Pick<Habit, 'title' | 'emoji' | 'days'>) => be.insert<Habit>('habits', { ...h, archived: false }),
  updateHabit: (id: string, patch: Partial<Habit>) => be.update<Habit>('habits', id, patch),
  deleteHabit: async (id: string) => {
    await be.remove('habits', id)
    if (isDemo) for (const l of await be.select<HabitLog>('habit_logs', [{ op: 'eq', col: 'habit_id', val: id }])) await be.remove('habit_logs', l.id)
  },
  habitLogsBetween: (from: string, to: string) =>
    be.select<HabitLog>('habit_logs', [
      { op: 'gte', col: 'day', val: from },
      { op: 'lte', col: 'day', val: to },
    ]),
  logHabit: (habit_id: string, day: string) => be.insert<HabitLog>('habit_logs', { habit_id, day }),
  unlogHabit: (logId: string) => be.remove('habit_logs', logId),

  async review(weekStart: string) {
    return (await be.select<WeeklyReview>('weekly_reviews', [{ op: 'eq', col: 'week_start', val: weekStart }]))[0] ?? null
  },
  saveReview(r: WeeklyReview) {
    const { id: _id, ...rest } = r
    return be.upsert<WeeklyReview>('weekly_reviews', { ...rest, updated_at: new Date().toISOString() }, ['user_id', 'week_start'])
  },
  async entriesOn(days: string[]) {
    const rows = await Promise.all(days.map((d) => be.select<JournalEntry>('journal_entries', [{ op: 'eq', col: 'day', val: d }])))
    return rows.flat()
  },

  async settings(): Promise<Settings | null> {
    return (await be.select<Settings>('settings'))[0] ?? null
  },
  saveSettings: (s: Settings) => be.upsert<Settings>('settings', { ...s, updated_at: new Date().toISOString() }, ['user_id']),
  savePushSubscription: (sub: { endpoint: string; p256dh: string; auth: string; user_agent: string }) =>
    be.upsert('push_subscriptions', sub, ['endpoint']),
  async deletePushSubscription(endpoint: string) {
    const rows = await be.select<{ id: string }>('push_subscriptions', [{ op: 'eq', col: 'endpoint', val: endpoint }])
    for (const r of rows) await be.remove('push_subscriptions', r.id)
  },
}

/** Carga datos de ejemplo la primera vez que se abre el modo demo. */
let seeding: Promise<void> | null = null
export function seedDemoIfEmpty(today: string) {
  seeding ??= seed(today)
  return seeding
}
async function seed(today: string) {
  if (!isDemo || store.tasks.length || store.goals.length || store.quotes.length) return
  const life = await db.addGoal({ title: 'Construir un negocio que me dé libertad', horizon: 'life', parent_id: null })
  const year = await db.addGoal({ title: 'Llegar a 10.000 € de MRR en Kretio', horizon: 'year', parent_id: life.id })
  const month = await db.addGoal({ title: 'Cerrar 5 clientes nuevos', horizon: 'month', parent_id: year.id })
  const exam = await db.addGoal({ title: 'Aprobar la Selectividad con nota', horizon: 'year', parent_id: null })
  const week = await db.addGoal({ title: 'Terminar temas 4 y 5 de Historia', horizon: 'week', parent_id: exam.id })
  const t1 = await db.addTask({ title: 'Demo con cliente de Kretio', day: today, is_top: true, goal_id: month.id })
  await db.updateTask(t1.id, { done: true })
  await db.addTask({ title: 'Repasar tema 4 de Historia', day: today, is_top: true, goal_id: week.id })
  await db.addTask({ title: 'Entreno de piernas', day: today, is_top: true, goal_id: null })
  await db.addTask({ title: 'Responder emails de soporte', day: today, is_top: false, goal_id: null })
  const q = await db.addQuote({
    text: 'Somos lo que hacemos repetidamente. La excelencia, entonces, no es un acto, sino un hábito.',
    author: 'Will Durant',
  })
  await db.pinQuote(q.id)
  await db.addQuote({ text: 'No es que tengamos poco tiempo, es que perdemos mucho.', author: 'Séneca' })
  const read = await db2.addHabit({ title: 'Leer 20 minutos', emoji: '📚', days: [0, 1, 2, 3, 4, 5, 6] })
  const gym = await db2.addHabit({ title: 'Entrenar', emoji: '💪', days: [0, 2, 4] })
  await db2.addHabit({ title: 'Sin móvil la primera hora', emoji: '📵', days: [0, 1, 2, 3, 4, 5, 6] })
  for (let i = 1; i <= 12; i++) await db2.logHabit(read.id, addDaysLocal(today, -i))
  for (const i of [2, 4, 7, 9, 11]) await db2.logHabit(gym.id, addDaysLocal(today, -i))
}
