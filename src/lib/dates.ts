/** Fecha local en formato YYYY-MM-DD (no UTC: el día cambia a medianoche de tu zona). */
export function toDay(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

const fmtLong = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const fmtShort = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })

export function longDate(day: string): string {
  const s = fmtLong.format(parseDay(day))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function shortDate(day: string): string {
  return fmtShort.format(parseDay(day))
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 13) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

/** 0 = lunes … 6 = domingo */
export function weekday(day: string): number {
  return (parseDay(day).getDay() + 6) % 7
}

/** Lunes de la semana del día dado */
export function weekStart(day: string): string {
  return addDays(day, -weekday(day))
}

const fmtDayMonth = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
export function weekLabel(start: string): string {
  return `${fmtDayMonth.format(parseDay(start))} – ${fmtDayMonth.format(parseDay(addDays(start, 6)))}`
}

export function addMonths(day: string, n: number): string {
  const d = parseDay(day)
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(d.getDate(), last))
  return toDay(target)
}
