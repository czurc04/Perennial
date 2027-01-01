import { AREAS, GOAL_KINDS, type CheckIn, type Data, type Day, type Extra, type Goal } from './types'

export const EMPTY: Data = { version: 1, goals: [], extras: [], days: [], checkIns: [] }

/** One saved thing. Each is synced on its own, so edits to different things never collide. */
export type Item =
  | { kind: 'goal'; value: Goal }
  | { kind: 'extra'; value: Extra }
  | { kind: 'day'; value: Day }
  | { kind: 'checkIn'; value: CheckIn }
  /** Exists only while Sunday emails are on. reminder/remind.js looks for it. */
  | { kind: 'reminder'; value: { id: 'reminder' } }

/** Items to save, by id. null means deleted. */
export type Changes = Map<string, Item | null>

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const hasStrings = (v: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => typeof v[k] === 'string')
const hasNumbers = (v: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => Number.isFinite(v[k]))
const hasId = (v: Record<string, unknown>) => typeof v.id === 'string' && /^[\w-]{1,100}$/.test(v.id)
const hasDates = (v: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => typeof v[k] === 'string' && /^\d{4}-\d\d-\d\d$/.test(v[k]))
const isListOf = (v: unknown, test: (x: Record<string, unknown>) => boolean) =>
  Array.isArray(v) && v.every((x) => isObject(x) && test(x))

const isAmount = (a: unknown) => isObject(a) && hasNumbers(a, 'from', 'now', 'target') && hasStrings(a, 'unit')

const isGoal = (g: unknown): g is Goal =>
  isObject(g) &&
  hasId(g) &&
  hasStrings(g, 'name', 'why') &&
  (AREAS as readonly unknown[]).includes(g.area) &&
  (g.kind === undefined || (GOAL_KINDS as readonly unknown[]).includes(g.kind)) &&
  (g.kind === 'number' ? isAmount(g.amount) : g.amount === undefined) &&
  hasNumbers(g, 'minutes') &&
  hasDates(g, 'start', 'due') &&
  isListOf(
    g.tasks,
    (t) => hasStrings(t, 'id', 'text') && Array.isArray(t.days) && t.days.every((d) => Number.isInteger(d)),
  ) &&
  isListOf(g.milestones, (m) => hasStrings(m, 'id', 'text', 'reached'))

const isExtra = (e: unknown): e is Extra =>
  isObject(e) && hasId(e) && hasStrings(e, 'text') && hasNumbers(e, 'minutes') && hasDates(e, 'added')

const isDay = (d: unknown): d is Day =>
  isObject(d) &&
  hasId(d) &&
  hasDates(d, 'date') &&
  hasNumbers(d, 'of') &&
  isListOf(d.done, (x) => hasStrings(x, 'task', 'goal') && (x.added === undefined || Number.isFinite(x.added)))

const isCheckIn = (c: unknown): c is CheckIn =>
  isObject(c) &&
  hasId(c) &&
  hasDates(c, 'date') &&
  hasStrings(c, 'win') &&
  isObject(c.rates) &&
  hasNumbers(c.rates, ...AREAS)

export const isData = (d: unknown): d is Data =>
  isObject(d) &&
  d.version === 1 &&
  Array.isArray(d.goals) &&
  d.goals.every(isGoal) &&
  Array.isArray(d.extras) &&
  d.extras.every(isExtra) &&
  Array.isArray(d.days) &&
  d.days.every(isDay) &&
  Array.isArray(d.checkIns) &&
  d.checkIns.every(isCheckIn) &&
  (d.reminder === undefined || typeof d.reminder === 'boolean')

export const isItem = (i: unknown): i is Item =>
  isObject(i) &&
  ((i.kind === 'goal' && isGoal(i.value)) ||
    (i.kind === 'extra' && isExtra(i.value)) ||
    (i.kind === 'day' && isDay(i.value)) ||
    (i.kind === 'checkIn' && isCheckIn(i.value)) ||
    (i.kind === 'reminder' && isObject(i.value) && i.value.id === 'reminder'))

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!isObject(a) || !isObject(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && same(a[k], b[k]))
}

export function toItems(data: Data): Map<string, Item> {
  return new Map<string, Item>([
    ...data.goals.map((value): [string, Item] => [value.id, { kind: 'goal', value }]),
    ...data.extras.map((value): [string, Item] => [value.id, { kind: 'extra', value }]),
    ...data.days.map((value): [string, Item] => [value.id, { kind: 'day', value }]),
    ...data.checkIns.map((value): [string, Item] => [value.id, { kind: 'checkIn', value }]),
    ...(data.reminder ? [['reminder', { kind: 'reminder', value: { id: 'reminder' } }] as [string, Item]] : []),
  ])
}

export function fromItems(items: Iterable<Item>): Data {
  const data: Data = { version: 1, goals: [], extras: [], days: [], checkIns: [] }
  for (const item of items) {
    if (item.kind === 'goal') data.goals.push(item.value)
    else if (item.kind === 'extra') data.extras.push(item.value)
    else if (item.kind === 'day') data.days.push(item.value)
    else if (item.kind === 'checkIn') data.checkIns.push(item.value)
    else data.reminder = true
  }
  // The online copy arrives in no useful order, so keep the garden in planting order.
  data.goals.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
  data.extras.sort((a, b) => a.added.localeCompare(b.added) || a.id.localeCompare(b.id))
  return data
}

/** What must change to turn `before` into `after`. */
export function diff(before: Data, after: Data): Changes {
  const a = toItems(before)
  const b = toItems(after)
  const changes: Changes = new Map()
  for (const [id, item] of b) if (!same(a.get(id), item)) changes.set(id, item)
  for (const id of a.keys()) if (!b.has(id)) changes.set(id, null)
  return changes
}

export function apply(data: Data, changes: Changes): Data {
  if (!changes.size) return data
  const items = toItems(data)
  for (const [id, item] of changes) {
    if (item) items.set(id, item)
    else items.delete(id)
  }
  return fromItems(items.values())
}
