import { describe, expect, test } from 'vitest'
import { EMPTY, apply, diff, isItem, toItems } from './data'
import { addDays, lastSunday, weekday } from './dates'
import { bloomMessage, countWeekdays, amountText, doneCount, firstDay, lastWeek, logAmount, pace, percent, progress, readNumber, seasonEnd, status, target, todayTasks, weekTasks, toggleTask, yearDots } from './goals'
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
  test('a weekly task is done once, on any day, and starts fresh on Monday', () => {
    const g = goal({ kind: 'keep', due: '2027-03-25', tasks: [{ id: 'w', text: 'w', days: [], weekly: true }, repeat('r', 3)] })
    const start = garden(g)
    // Ten of twelve weeks for each, and it isn't one of the day's own tasks.
    expect(target(g)).toBe(20)
    expect(ids(start, '2027-01-06')).toEqual(['r'])
    expect(weekTasks(start, '2027-01-06')).toMatchObject([{ id: 'w', done: false }])
    // Left for later, it doesn't make Wednesday look unfinished.
    expect(check(start, '2027-01-06', 'r').days[0]).toMatchObject({ of: 1 })
    // Done on Tuesday, a day with nothing else.
    const d = check(start, '2027-01-05', 'w')
    expect(d.days[0]).toMatchObject({ date: '2027-01-05', of: 1 })
    expect(weekTasks(d, '2027-01-04')).toMatchObject([{ done: true, on: '2027-01-05' }])
    expect(weekTasks(d, '2027-01-10')).toMatchObject([{ done: true, on: '2027-01-05' }])
    expect(weekTasks(d, '2027-01-11')).toMatchObject([{ done: false }])
    expect(weekTasks(d, '2027-01-03')).toMatchObject([{ done: false }])
    expect(lastWeek(d, '2027-01-10').Health).toEqual({ goals: 1, done: 1, of: 2 })
    expect(doneCount(g, d.days)).toBe(1)
    expect(check(d, '2027-01-05', 'w')).toEqual(start)
    expect([...toItems(d).values()].every(isItem)).toBe(true)
    // Doing it on Wednesday doesn't cover for that day's own task.
    expect(yearDots(check(start, '2027-01-06', 'w'), 2027, '2027-01-08')[0].dots[5].kind).toBe('some')
  })
  test('a past day can be filled in later, and counts like any other', () => {
    const g = goal({ tasks: [once('a'), repeat('r', 1)] })
    let d: Data = { ...garden(g), extras: [{ id: 'x', text: 'Walk', minutes: 10, added: '2027-01-06' }] }
    // Monday, looked back on from Wednesday. The to-do was added after it.
    expect(ids(d, '2027-01-04')).toEqual(['a', 'r'])
    d = check(check(d, '2027-01-04', 'a'), '2027-01-04', 'r')
    expect(doneCount(g, d.days)).toBe(2)
    expect(ids(d, '2027-01-06')).toEqual(['x'])
    expect(yearDots(d, 2027, '2027-01-06')[0].dots[3].kind).toBe('all')
    expect(firstDay(d, '2027-01-06')).toBe('2027-01-01')
    expect(firstDay(EMPTY, '2027-01-06')).toBe('2027-01-05')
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

describe('kinds of goals', () => {
  test('a habit blooms after a season and never stops', () => {
    const lift = goal({ kind: 'keep', due: seasonEnd('2027-01-01'), tasks: [repeat('r', 1, 3, 5)] })
    // Three a week for twelve weeks, with one in five to spare.
    expect(target(lift)).toBe(29)
    let d = garden(lift)
    for (let day = '2027-01-01'; day < '2027-07-01'; day = addDays(day, 1)) if (ids(d, day).length) d = check(d, day, 'r')
    expect(progress(lift, d.days)).toBe(1)
    expect(doneCount(lift, d.days)).toBeGreaterThan(70)
    expect(ids(d, '2027-07-02')).toEqual(['r'])
    expect(status(lift, [])).toBe('0 times so far')
    expect(status({ ...lift, tasks: [repeat('a', 1), repeat('b', 1)] }, [])).toBe('0 small tasks done so far')
  })
  test('a number grows its flower up or down, and tasks end once it is reached', () => {
    const save = goal({ kind: 'number', amount: { from: 200, now: 600, target: 1000, unit: '$' }, tasks: [repeat('r', 5)] })
    expect(progress(save, [])).toBe(0.5)
    expect(status(save, [])).toBe('$600 now, aiming for $1,000')
    expect(ids(garden(save), '2027-01-01')).toEqual(['r'])
    const reached = goal({ ...save, amount: { ...save.amount!, now: 1100 } })
    expect(progress(reached, [])).toBe(1)
    expect(ids(garden(reached), '2027-01-01')).toEqual([])
    expect(progress(goal({ kind: 'number', amount: { from: 30, now: 27, target: 25, unit: 'minutes' } }), [])).toBe(0.6)
    expect(progress(goal({ kind: 'number', amount: { from: 0, now: -5, target: 10, unit: '' } }), [])).toBe(0)
  })
  test('the pace says how much to do, and follows what has been done', () => {
    const save = { from: 0, now: 0, target: 5000 }
    expect(pace(save, '$', '2027-12-31', '2026-12-31')).toBe('$96 a week')
    // Nothing saved for five weeks means a little more each week.
    expect(pace(save, '$', '2027-12-31', '2027-02-04')).toBe('$107 a week')
    expect(pace({ ...save, target: 12 }, 'books', '2027-12-31', '2026-12-31')).toBe('1 book a month')
    expect(pace({ ...save, target: 50 }, 'books', '2027-12-31', '2026-12-31')).toBe('4.5 books a month')
    expect(pace({ from: 30, now: 30, target: 25 }, 'minutes', '2027-03-01', '2027-01-01')).toBe('3 minutes less a month')
    expect(pace({ ...save, now: 4950 }, '$', '2027-01-04', '2027-01-01')).toBe('$50 to go')
    expect(pace({ ...save, now: 5000 }, '$', '2027-12-31', '2027-01-01')).toBe('')
    expect(pace(save, '$', '2027-01-01', '2027-01-01')).toBe('')
  })
  test('checking off a task can add to the number, and un-checking takes it back', () => {
    const start = garden(goal({ kind: 'number', amount: { from: 0, now: 100, target: 5000, unit: '$' }, tasks: [repeat('r', 5)] }))
    const task = { id: 'r', goal: 'g' }
    const logged = logAmount(check(start, '2027-01-01', 'r'), '2027-01-01', task, 96.5)
    expect(logged.goals[0].amount!.now).toBe(196.5)
    expect(todayTasks(logged, '2027-01-01')[0].added).toBe(96.5)
    expect([...toItems(logged).values()].every(isItem)).toBe(true)
    // Correcting it replaces the first amount.
    expect(logAmount(logged, '2027-01-01', task, 50).goals[0].amount!.now).toBe(150)
    expect(check(logged, '2027-01-01', 'r')).toEqual(start)
    expect(logAmount(start, '2027-01-01', task, 50)).toBe(start)
  })
  test('amounts are read and written the way people type them', () => {
    expect(readNumber(' $1,000.50 ')).toBe(1000.5)
    expect(readNumber('')).toBeNaN()
    expect(readNumber('lots')).toBeNaN()
    expect(amountText(12, 'books')).toBe('12 books')
    expect(amountText(-1200, '$')).toBe('-$1,200')
  })
  test('every kind can be saved, and goals from before still load', () => {
    const amount = { from: 0, now: 0, target: 5, unit: '' }
    const ok = (g: Goal) => isItem({ kind: 'goal', value: g })
    expect([goal(), goal({ kind: 'keep' }), goal({ kind: 'finish' }), goal({ kind: 'number', amount })].every(ok)).toBe(true)
    expect(ok(goal({ kind: 'number' }))).toBe(false)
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
