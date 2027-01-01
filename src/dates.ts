import type { DateString } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toDateString = (d: Date): DateString =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Noon, so that a clock change can never move it to another day. */
export function parseDate(date: DateString): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(date: DateString, n: number): DateString {
  const d = parseDate(date)
  d.setDate(d.getDate() + n)
  return toDateString(d)
}

export const weekday = (date: DateString) => parseDate(date).getDay()

export const daysBetween = (from: DateString, to: DateString) =>
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000)

/** The Sunday on or before a date. A check-in on any day belongs to that Sunday. */
export const lastSunday = (date: DateString) => addDays(date, -weekday(date))

/** The Monday a week starts on, so that Sunday's check-in closes it. */
export const weekStart = (date: DateString) => addDays(date, -((weekday(date) + 6) % 7))

export const longDate = (date: DateString) =>
  parseDate(date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

export const shortDate = (date: DateString) =>
  parseDate(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
