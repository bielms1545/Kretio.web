export type Horizon = 'life' | 'year' | 'month' | 'week'

export interface Goal {
  id: string
  title: string
  horizon: Horizon
  parent_id: string | null
  done: boolean
  done_at: string | null
  created_at: string
}

export interface Task {
  id: string
  title: string
  day: string // YYYY-MM-DD
  done: boolean
  done_at: string | null
  is_top: boolean
  goal_id: string | null
  position: number
  created_at: string
}

export interface JournalEntry {
  id?: string
  day: string
  productivity: number | null
  mood: number | null
  energy: number | null
  sleep_hours: number | null
  went_well: string
  improve: string
  grateful: string
  notes: string
  updated_at?: string
}

export interface Quote {
  id: string
  text: string
  author: string
  pinned: boolean
  created_at: string
}

export const HORIZONS: { key: Horizon; label: string; short: string }[] = [
  { key: 'life', label: 'Vida', short: 'VIDA' },
  { key: 'year', label: 'Este año', short: 'AÑO' },
  { key: 'month', label: 'Este mes', short: 'MES' },
  { key: 'week', label: 'Esta semana', short: 'SEM' },
]

export interface Habit {
  id: string
  title: string
  emoji: string
  /** Días en que toca: 0 = lunes … 6 = domingo */
  days: number[]
  archived: boolean
  created_at: string
}

export interface HabitLog {
  id: string
  habit_id: string
  day: string
}

export interface WeeklyReview {
  id?: string
  week_start: string
  rating: number | null
  wins: string
  lessons: string
  next_focus: string
  updated_at?: string
}

export interface Settings {
  timezone: string
  morning_enabled: boolean
  morning_time: string
  evening_enabled: boolean
  evening_time: string
}

export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
