import { describe, expect, test } from 'vitest'
import { EMPTY, apply, diff, isItem, toItems } from './data'
import { addDays, lastSunday, weekday } from './dates'
import { bloomMessage, countWeekdays, doneCount, lastWeek, percent, progress, target, todayTasks, toggleTask, yearDots } from './goals'
import type { Data, Goal, Task } from './types'

const goal = (part: Partial<Goal> = {}): Goal => ({
  id: 'g', name: 'Swim', area: 'Health', why: '', minutes: 15, start: '2027-01-01', due: '2027-12-31',
  tasks: [], milestones: [], ...part,
})
const once = (id: string): Task => ({ id, text: id, days: [] })
const repeat = (id: string, ...days: number[]): Task => ({ id, text: id, days })
const garden = (...goals: Goal[]): Data => ({ ...EMPTY, goals })
const ids = (d: Data, date: string) => todayTasks(d, date).map((t) => t.id)
const check = (d: Data, date: string, id: string, g = 'g') => toggleTask(d, date, { id, goal: g })

describe('dates', () => {
  test('stay right across months, leap years and clock changes', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-13', 2)).toBe('2027-03-15')
    expect(weekday('2027-06-16')).toBe(3)
  })
  test('a check-in belongs to the Sunday on or before it', () => {
    expect(lastSunday('2027-01-03')).toBe('2027-01-03')
    expect(lastSunday('2027-01-09')).toBe('2027-01-03')
  })
  test('weekday counts match counting one day at a time', () => {
    for (const [days, from, to] of [[[1, 3, 5], '2027-01-01', '2027-03-20'], [[0], '2027-01-04', '2027-01-09'], [[0, 1, 2, 3, 4, 5, 6], '2027-01-01', '2027-12-31']] as const) {
      let n = 0
      for (let d: string = from; d <= to; d = addDays(d, 1)) if ((days as readonly number[]).includes(weekday(d))) n++
      expect(countWeekdays([...days], from, to)).toBe(n)
    }
    expect(countWeekdays([1], '2027-02-01', '2027-01-01')).toBe(0)
  })
})

describe('the last seven days', () => {
  test('counts repeats per day and a waiting one-time task once', () => {
    let d = garden(
      goal({ start: '2026-12-01', tasks: [once('a'), once('b'), repeat('r', 1, 3, 5)] }),
      goal({ id: 's', area: 'School', start: '2026-12-01', tasks: [repeat('q', 2)] }),
      goal({ id: 'f', area: 'Fun', start: '2027-06-01', tasks: [repeat('z', 1)] }),
    )
    // Before the week, so it doesn't count.
    d = check(d, '2026-12-27', 'a')
    d = check(d, '2026-12-28', 'r')
    d = check(d, '2026-12-30', 'r')
    const week = lastWeek(d, '2027-01-03')
    expect(week.Health).toEqual({ goals: 1, done: 2, of: 4 })
    expect(week.School).toEqual({ goals: 1, done: 0, of: 1 })
    expect(week.Fun).toEqual({ goals: 1, done: 0, of: 0 })
    expect(week.Money).toEqual({ goals: 0, done: 0, of: 0 })
    expect(lastWeek(check(d, '2027-01-02', 'b'), '2027-01-03').Health).toEqual({ goals: 1, done: 3, of: 4 })
  })
  test('quick to-dos and removed goals are left out', () => {
    let d: Data = { ...garden(goal({ tasks: [repeat('r', 5)] })), extras: [{ id: 'x', text: 'Walk', minutes: 10, added: '2027-01-01' }] }
    d = check(check(d, '2027-01-01', 'x', ''), '2027-01-01', 'r')
    expect(lastWeek(d, '2027-01-01').Health).toEqual({ goals: 1, done: 1, of: 1 })
    expect(lastWeek({ ...d, goals: [] }, '2027-01-01').Health).toEqual({ goals: 0, done: 0, of: 0 })
  })
})

describe('today', () => {
  test('shows one single step at a time, and the next one tomorrow', () => {
    let d = garden(goal({ tasks: [once('a'), once('b')] }))
    expect(ids(d, '2027-01-01')).toEqual(['a'])
    d = check(d, '2027-01-01', 'a')
    expect(ids(d, '2027-01-01')).toEqual(['a'])
    expect(ids(d, '2027-01-02')).toEqual(['b'])
  })
  test('shows repeating tasks only on their days, once the goal has started', () => {
    const d = garden(goal({ start: '2027-01-04', tasks: [repeat('r', 1)] }))
    expect(ids(d, '2027-01-04')).toEqual(['r'])
    expect(ids(d, '2027-01-05')).toEqual([])
    expect(ids(d, '2026-12-28')).toEqual([])
  })
  test('an extra stays until it is done', () => {
    let d: Data = { ...EMPTY, extras: [{ id: 'x', text: 'Walk', minutes: 10, added: '2027-01-01' }] }
    expect(ids(d, '2027-01-05')).toEqual(['x'])
    d = check(d, '2027-01-05', 'x', '')
    expect(ids(d, '2027-01-05')).toEqual(['x'])
    expect(ids(d, '2027-01-06')).toEqual([])
  })
  test('un-checking puts everything back', () => {
    const d = garden(goal({ tasks: [repeat('r', 5)] }))
    expect(check(check(d, '2027-01-01', 'r'), '2027-01-01', 'r')).toEqual(d)
  })
})

describe('growing', () => {
  const ten = goal({ tasks: Array.from({ length: 10 }, (_, i) => once(`t${i}`)) })

  test('leaves room to miss one repeat in five', () => {
    expect(target(goal({ due: '2027-01-10', tasks: [repeat('r', 0, 1, 2, 3, 4, 5, 6), once('a')] }))).toBe(9)
    expect(target(goal())).toBe(1)
  })
  test('blooms at 70 percent and says so once', () => {
    let d = garden(ten)
    const said: string[] = []
    for (let i = 0; i < 10; i++) {
      const next = check(d, addDays('2027-01-01', i), `t${i}`)
      said.push(bloomMessage(d, next, 'g'))
      d = next
    }
    expect(said.map((s, i) => (s ? i + 1 : 0)).filter(Boolean)).toEqual([7, 10])
    expect(progress(ten, d.days)).toBe(1)
    expect(doneCount(ten, d.days)).toBe(10)
  })
  test('never says 100% early', () => {
    expect(percent(0.999)).toBe('99%')
    expect(percent(0.29)).toBe('29%')
    expect(percent(1)).toBe('100%')
  })
  test('a goal in full bloom stops asking for more', () => {
    const d = check(garden(goal({ due: '2027-01-01', tasks: [repeat('r', 5)] })), '2027-01-01', 'r')
    expect(todayTasks(d, '2027-01-01').map((t) => t.done)).toEqual([true])
    expect(ids(d, '2027-01-08')).toEqual([])
  })
})

test('the year shows full, partial, rest and open days', () => {
  let d = garden(goal({ tasks: [repeat('r', 1, 2), repeat('s', 1)] }))
  d = check(d, '2027-01-04', 'r')
  d = check(d, '2027-01-05', 'r')
  const months = yearDots(d, 2027, '2027-01-07')
  expect(months.flatMap((m) => m.dots)).toHaveLength(365)
  expect(months[0].dots.slice(2, 8).map((x) => x.kind)).toEqual(['rest', 'some', 'all', 'rest', 'open', 'open'])
  expect(yearDots(EMPTY, 2028, '2028-01-01').flatMap((m) => m.dots)).toHaveLength(366)
})

test('everything saved can be read back, and a delete can be undone', () => {
  const rates = { Health: 5, School: 5, Money: 5, Mind: 5, People: 5, Fun: 5 }
  const d: Data = {
    ...check(garden(goal({ tasks: [once('a')], milestones: [{ id: 'm', text: 'x', reached: '' }] })), '2027-01-01', 'a'),
    extras: [{ id: 'x', text: 'Walk', minutes: 10, added: '2027-01-01' }],
    checkIns: [{ id: 'week-2027-01-03', date: '2027-01-03', rates, win: '' }],
  }
  const items = [...toItems(d).values()]
  expect(items).toHaveLength(4)
  expect(JSON.parse(JSON.stringify(items)).every(isItem)).toBe(true)
  const without = { ...d, goals: [] }
  expect(apply(without, diff(without, d))).toEqual(d)
})
