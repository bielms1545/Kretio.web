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
