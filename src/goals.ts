import { addDays, daysBetween, weekStart, weekday } from './dates'
import { AREAS, type Amount, type Area, type Data, type DateString, type Day, type Goal, type Plan } from './types'

/** Ready-made first steps for each part of life. Everything can be edited before planting. */
export const TEMPLATES: Record<Area, { steps: string[]; routine: string }> = {
  Health: { steps: ['Choose the easiest version of this', 'Set out what you need the night before'], routine: 'Do a little, even if it is short' },
  School: { steps: ['List everything that has to get done', 'Finish the smallest piece'], routine: 'Work on the next piece' },
  Money: { steps: ['Write down the exact amount', 'Move a first small amount'], routine: 'Move a small amount' },
  Mind: { steps: ['Choose a quiet time of day', 'Try it once, badly is fine'], routine: 'Take some quiet time for this' },
  People: { steps: ['Choose who this is about', 'Send one message'], routine: 'Reach out to someone' },
  Fun: { steps: ['Write down three ideas', 'Pick the easiest one to start'], routine: 'Spend a little time on this' },
}

/** One small thing to do when a part of life scores lowest in a check-in. */
export const IDEAS: Record<Area, string> = {
  Health: 'Take a 15 minute walk',
  School: 'Clear one small assignment',
  Money: 'Check your balance',
  Mind: 'Sit outside for 10 minutes',
  People: 'Text a friend you miss',
  Fun: 'Plan one fun thing for this week',
}

export type TodayTask = { id: string; goal: string; text: string; from: string; minutes: number; done: boolean; added?: number }

/** A weekly task, and the day it was done if it has been. */
export type WeekTask = TodayTask & { on?: DateString }

export const repeats = (p: Plan) => p.days.length > 0 || !!p.weekly

const dayOf = (data: Data, date: DateString) => data.days.find((d) => d.date === date)

/** How many of these weekdays fall between two dates, counting both ends. */
export function countWeekdays(days: number[], from: DateString, to: DateString): number {
  const length = daysBetween(from, to) + 1
  if (length <= 0) return 0
  const first = weekday(from)
  return new Set(days).size === 0
    ? 0
    : [...new Set(days)].reduce((sum, d) => {
        const offset = (d - first + 7) % 7
        return sum + (offset < length ? Math.floor((length - 1 - offset) / 7) + 1 : 0)
      }, 0)
}

/** A habit's first season, in days. It is twelve whole weeks. */
const SEASON = 84
export const seasonEnd = (start: DateString) => addDays(start, SEASON - 1)

/** Small tasks needed for full bloom. One in five repeats can be missed without falling short. */
export function target(goal: Goal): number {
  const once = goal.tasks.filter((t) => !repeats(t)).length
  const weeks = Math.max(0, Math.ceil((daysBetween(goal.start, goal.due) + 1) / 7))
  const times = goal.tasks.reduce((sum, t) => sum + (t.weekly ? weeks : countWeekdays(t.days, goal.start, goal.due)), 0)
  return Math.max(1, once + Math.ceil(times * 0.8))
}

export const doneCount = (goal: Goal, days: Day[]) =>
  days.reduce((sum, d) => sum + d.done.filter((x) => x.goal === goal.id).length, 0)

export function progress(goal: Goal, days: Day[]): number {
  if (goal.amount) {
    const { from, now, target: to } = goal.amount
    return from === to ? 1 : Math.min(1, Math.max(0, (now - from) / (to - from)))
  }
  return Math.min(1, doneCount(goal, days) / target(goal))
}

/** "$1,000" or "12 books". */
export function amountText(n: number, unit: string): string {
  const number = n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (/^[$€£]$/.test(unit)) return n < 0 ? `-${unit}${number.slice(1)}` : unit + number
  // "1 book", though it was typed as "books".
  const word = n === 1 ? unit.replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1') : unit
  return word ? `${number} ${word}` : number
}

/**
 * How fast a number has to move to arrive on time, like "$96 a week" or "1 book a
 * month". Empty once it has arrived or the date has passed.
 */
export function pace({ now, from, target }: Omit<Amount, 'unit'>, unit: string, due: DateString, today: DateString): string {
  const down = target < from
  const left = down ? now - target : target - now
  const days = daysBetween(today, due)
  if (left <= 0 || days <= 0) return ''
  const weekly = (left / days) * 7
  // A whole month is easier to picture than a fraction of a book.
  const [period, exact] = days < 7 ? ['to go', left] : weekly < 1 && days > 31 ? ['a month', (left / days) * 30.4375] : ['a week', weekly]
  // Rounded up so keeping the pace gets there, except by a sliver: 12 books in a year is 1 a month, not 1.5.
  const step = exact >= 10 ? 1 : exact >= 1 ? 0.5 : 0.1
  const amount = Math.min(left, Math.round(Math.ceil(exact / step - 0.05) * step * 100) / 100)
  return [amountText(amount, unit), down && 'less', period].filter(Boolean).join(' ')
}

/** Reads "$1,000" as 1000. NaN when it isn't a number. */
export function readNumber(text: string): number {
  const digits = text.replace(/[$€£,\s]/g, '')
  return digits ? Number(digits) : NaN
}

/** "3 times", or "3 small tasks" for a habit made of several. */
function habitCount(goal: Goal, n: number): string {
  const word = goal.tasks.length > 1 ? 'small task' : 'time'
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** How a goal is going, in a few words. */
export function shortStatus(goal: Goal, days: Day[]): string {
  return goal.kind === 'keep' ? habitCount(goal, doneCount(goal, days)) : percent(progress(goal, days))
}

/** How a goal is going, in a sentence. */
export function status(goal: Goal, days: Day[]): string {
  if (goal.amount) return `${amountText(goal.amount.now, goal.amount.unit)} now, aiming for ${amountText(goal.amount.target, goal.amount.unit)}`
  const n = doneCount(goal, days)
  return goal.kind === 'keep' ? `${habitCount(goal, n)}${goal.tasks.length > 1 ? ' done' : ''} so far` : `${n} of ${target(goal)} small tasks done`
}

/** What it takes to get this goal's flower to full bloom. */
export function promise(goal: Goal): string {
  if (goal.amount) return `Its flower grows as you get closer to ${amountText(goal.amount.target, goal.amount.unit)}.`
  if (goal.kind === 'keep') return `No finish line. Its flower is in full bloom after ${habitCount(goal, target(goal))}, and you keep going from there.`
  return `Full bloom after ${target(goal)} small tasks.`
}

export const withAmountNow = (goal: Goal & { amount: Amount }, now: number): Goal => ({ ...goal, amount: { ...goal.amount, now } })

/** Rounded down, so nothing says 100% before it is finished. */
export const percent = (p: number) => `${Math.floor(p * 100 + 1e-9)}%`

export const SPROUT = 0.05
export const BUD = 0.35
export const BLOOM = 0.7

export function stage(p: number): string {
  if (p >= 1) return 'Full bloom'
  if (p >= BLOOM) return 'Blooming'
  if (p >= BUD) return 'In bud'
  if (p >= SPROUT) return 'Sprouting'
  return 'Just planted'
}

/** What belongs to a certain day. Weekly tasks are in weekTasks. */
export function todayTasks(data: Data, date: DateString): TodayTask[] {
  const done = dayOf(data, date)?.done ?? []
  const everDone = new Set(data.days.flatMap((d) => d.done.map((x) => x.task)))
  const list: TodayTask[] = []

  for (const goal of data.goals) {
    if (goal.start > date) continue
    // A habit keeps going after its flower is in full bloom.
    const bloomed = goal.kind !== 'keep' && progress(goal, data.days) >= 1
    const doneNow = (id: string) => done.some((x) => x.task === id)
    const once = goal.tasks.filter((t) => !repeats(t))
    // One step a day: the next one waits until tomorrow.
    const finished = once.filter((t) => doneNow(t.id))
    const next = finished.length ? finished : once.filter((t) => !everDone.has(t.id)).slice(0, 1)
    const daily = goal.tasks.filter((t) => t.days.includes(weekday(date)) || (t.days.length && doneNow(t.id)))
    for (const t of [...next, ...daily]) {
      if (bloomed && !doneNow(t.id)) continue
      list.push({ id: t.id, goal: goal.id, text: t.text, from: goal.name, minutes: goal.minutes, done: doneNow(t.id), added: done.find((x) => x.task === t.id)?.added })
    }
  }
  for (const e of data.extras) {
    const now = done.some((x) => x.task === e.id)
    if (now || (!everDone.has(e.id) && e.added <= date))
      list.push({ id: e.id, goal: '', text: e.text, from: 'Quick to-do', minutes: e.minutes, done: now })
  }
  return list
}

/** What can be done on any day of the week that a date is in. */
export function weekTasks(data: Data, date: DateString): WeekTask[] {
  const monday = weekStart(date)
  const week = data.days.filter((d) => d.date >= monday && d.date <= addDays(monday, 6))
  return data.goals
    .filter((g) => g.start <= date)
    .flatMap((goal) => {
      const bloomed = goal.kind !== 'keep' && progress(goal, data.days) >= 1
      return goal.tasks
        .filter((t) => t.weekly)
        .map((t) => {
          const day = week.find((d) => d.done.some((x) => x.task === t.id))
          const added = day?.done.find((x) => x.task === t.id)?.added
          return { id: t.id, goal: goal.id, text: t.text, from: goal.name, minutes: goal.minutes, done: !!day, on: day?.date, added }
        })
        .filter((t) => t.done || !bloomed)
    })
}

/** How many tasks a day had. A weekly one only counts on the day it was done, so leaving it for later never makes a day look unfinished. */
const dayCount = (data: Data, date: DateString) =>
  todayTasks(data, date).length + weekTasks(data, date).filter((t) => t.on === date).length

export type Week = { goals: number; done: number; of: number }

/** What was planned and done for each part of life in the seven days ending on a date. */
export function lastWeek(data: Data, date: DateString): Record<Area, Week> {
  const week = Object.fromEntries(AREAS.map((a) => [a, { goals: 0, done: 0, of: 0 }])) as Record<Area, Week>
  const seen = new Map<string, { area: Area; done: boolean }>()
  for (const g of data.goals) week[g.area].goals++
  for (let day = addDays(date, -6); day <= date; day = addDays(day, 1)) {
    // Each day as it stood then, without what was finished later.
    const then = { ...data, days: data.days.filter((d) => d.date <= day) }
    for (const t of todayTasks(then, day)) {
      const goal = data.goals.find((g) => g.id === t.goal)
      if (!goal) continue
      const daily = goal.tasks.some((x) => x.id === t.id && x.days.length)
      // A one-time task waits on Today until it is done, but it is still only one task.
      const key = daily ? `${t.id} ${day}` : t.id
      seen.set(key, { area: goal.area, done: t.done || !!seen.get(key)?.done })
    }
  }
  // A weekly task is one thing to do, whichever day it was done on.
  const lately = data.days.filter((d) => d.date >= addDays(date, -6) && d.date <= date)
  for (const goal of data.goals) {
    if (goal.start > date) continue
    const bloomed = goal.kind !== 'keep' && progress(goal, data.days) >= 1
    for (const t of goal.tasks.filter((x) => x.weekly)) {
      const done = lately.some((d) => d.done.some((x) => x.task === t.id))
      if (done || !bloomed) seen.set(t.id, { area: goal.area, done })
    }
  }
  for (const { area, done } of seen.values()) {
    week[area].of++
    if (done) week[area].done++
  }
  return week
}

const addToGoal = (data: Data, id: string, added: number): Data => ({
  ...data,
  goals: data.goals.map((g) => (g.id === id && g.amount ? withAmountNow({ ...g, amount: g.amount }, Math.round((g.amount.now + added) * 100) / 100) : g)),
})

/** Adds to a number goal, remembered with the finished task that did it. */
export function logAmount(data: Data, date: DateString, task: { id: string; goal: string }, added: number): Data {
  const before = dayOf(data, date)?.done.find((x) => x.task === task.id)
  if (!before) return data
  return {
    ...addToGoal(data, task.goal, added - (before.added ?? 0)),
    days: data.days.map((d) => (d.date === date ? { ...d, done: d.done.map((x) => (x.task === task.id ? { ...x, added } : x)) } : d)),
  }
}

/** Checks a task off, or un-checks it. */
export function toggleTask(data: Data, date: DateString, task: { id: string; goal: string }): Data {
  const day: Day = dayOf(data, date) ?? { id: `day-${date}`, date, done: [], of: 0 }
  const was = day.done.find((x) => x.task === task.id)
  // Un-checking also takes back what it added.
  if (was?.added) data = addToGoal(data, task.goal, -was.added)
  const done = was ? day.done.filter((x) => x.task !== task.id) : [...day.done, { task: task.id, goal: task.goal }]
  const others = data.days.filter((d) => d.date !== date)
  if (!done.length) return { ...data, days: others }
  const next = { ...data, days: [...others, { ...day, done }] }
  const of = dayCount(next, date)
  return { ...next, days: [...others, { ...day, done, of }] }
}

/** Something to celebrate when a goal crosses into bloom, otherwise ''. */
export function bloomMessage(before: Data, after: Data, goalId: string): string {
  const goal = after.goals.find((g) => g.id === goalId)
  if (!goal) return ''
  const a = progress(goal, before.days)
  const b = progress(goal, after.days)
  if (a < 1 && b >= 1) return `${goal.name} is in full bloom.`
  if (a < BLOOM && b >= BLOOM) return `${goal.name} just bloomed.`
  return ''
}

/** The first day there is anything to look back on. Yesterday can always be opened. */
export function firstDay(data: Data, today: DateString): DateString {
  return [addDays(today, -1), ...data.goals.map((g) => g.start), ...data.extras.map((e) => e.added), ...data.days.map((d) => d.date)].sort()[0]
}

export type Dot = 'all' | 'some' | 'rest' | 'open'

/** How each day of a year went. Days before the first goal and days to come are open. */
export function yearDots(data: Data, year: number, today: DateString): { name: string; dots: { date: DateString; kind: Dot }[] }[] {
  const byDate = new Map(data.days.map((d) => [d.date, d]))
  const firsts = [...data.goals.map((g) => g.start), ...data.days.map((d) => d.date)].sort()
  const first = firsts[0] ?? '9999-12-31'
  const todayCount = dayCount(data, today)
  const months = Array.from({ length: 12 }, (_, m) => ({
    name: new Date(year, m, 1).toLocaleDateString('en-US', { month: 'long' }),
    dots: [] as { date: DateString; kind: Dot }[],
  }))
  for (let date = `${year}-01-01`; date.startsWith(String(year)); date = addDays(date, 1)) {
    const day = byDate.get(date)
    const of = date === today ? todayCount : (day?.of ?? 0)
    const kind: Dot = day ? (day.done.length >= of ? 'all' : 'some') : date < today && date >= first ? 'rest' : 'open'
    months[Number(date.slice(5, 7)) - 1].dots.push({ date, kind })
  }
  return months
}
