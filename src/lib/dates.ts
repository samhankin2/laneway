import type { Day } from './types'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** A YYYY-MM-DD as a UTC date: arithmetic without time zones. */
const at = (d: Day): Date => new Date(`${d}T00:00:00Z`)
const iso = (d: Date): Day => d.toISOString().slice(0, 10)

export function today(): Day {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(at(s)) === s
export const addDays = (d: Day, n: number): Day => iso(new Date(at(d).getTime() + n * 86_400_000))
/** 0 = Monday. */
export const weekday = (d: Day): number => (at(d).getUTCDay() + 6) % 7
export const dow = (d: Day): string => DOW[weekday(d)]
export const dayNum = (d: Day): number => at(d).getUTCDate()
export const monthKey = (d: Day): string => d.slice(0, 7)
export const monthLabel = (key: string): string => `${MONTHS_LONG[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`
export const daysBetween = (a: Day, b: Day): number => Math.round((at(b).getTime() - at(a).getTime()) / 86_400_000)
export const monday = (d: Day): Day => addDays(d, -weekday(d))

/** "Wed 16 Dec" */
export const dayLabel = (d: Day): string => `${dow(d)} ${dayNum(d)} ${MONTHS[Number(d.slice(5, 7)) - 1]}`
/** "16 Dec" */
export const shortDate = (d: Day): string => `${dayNum(d)} ${MONTHS[Number(d.slice(5, 7)) - 1]}`

/** "12 to 18 Dec", "29 Dec to 4 Jan" */
export function rangeLabel(a: Day, b: Day): string {
  if (a === b) return shortDate(a)
  return a.slice(0, 7) === b.slice(0, 7) ? `${dayNum(a)} to ${shortDate(b)}` : `${shortDate(a)} to ${shortDate(b)}`
}

/** "18:30" -> "6:30 pm" */
export function timeLabel(t: string | null): string {
  if (!t) return 'Any time'
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + by, 1))
  return iso(d).slice(0, 7)
}

/** Days of a month's grid, Monday first, with nulls for the blanks. */
export function monthGrid(key: string): (Day | null)[] {
  const first = `${key}-01`
  const cells: (Day | null)[] = Array.from({ length: weekday(first) }, () => null)
  for (let d = first; monthKey(d) === key; d = addDays(d, 1)) cells.push(d)
  while (cells.length % 7) cells.push(null)
  return cells
}

/** "2h", "3d" ago from an ISO or SQLite UTC timestamp. */
export function ago(ts: string): string {
  const t = Date.parse(ts.includes('T') ? ts : `${ts.replace(' ', 'T')}Z`)
  const mins = Math.max(0, Math.round((Date.now() - t) / 60_000))
  if (mins < 60) return `${Math.max(1, mins)}m`
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`
  return `${Math.round(mins / 1440)}d`
}
