import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { addDays, shortDate, toDateString } from './dates'
import { QUICK_TIMES, durationText, readDuration } from './duration'
import { Flower, flowerName } from './flowers'
import { TEMPLATES, amountText, pace, promise, readNumber, repeats, seasonEnd } from './goals'
import { DayPicker, when } from './DayPicker'
import { PHOTOS } from './photos'
import { newId, type Store } from './store'
import { AREAS, type Area, type Goal, type GoalKind, type Plan, type Task } from './types'

export const KIND_OPTIONS: [GoalKind, string, string][] = [
  ['keep', 'Do something regularly', 'Start a habit or stick with one, like lifting weights or reading at night'],
  ['finish', 'Finish something', 'It has an end, like running a 5K or cleaning out the garage'],
  ['number', 'Reach a number', 'Something you can count, like saving $1,000 or reading 12 books'],
]

const NAMES: Record<GoalKind, [question: string, example: string]> = {
  keep: ['What do you want to do regularly?', 'Lift weights'],
  finish: ['What do you want to finish?', 'Run a 5K'],
  number: ['What are you working toward?', 'Save for a trip'],
}

type StepId = 'kind' | 'name' | 'area' | 'helpers' | 'amount' | 'steps' | 'days' | 'minutes' | 'due' | 'why' | 'ready'
const STEPS: Record<GoalKind, StepId[]> = {
  keep: ['kind', 'area', 'name', 'helpers', 'days', 'minutes', 'why', 'ready'],
  finish: ['kind', 'area', 'name', 'steps', 'days', 'minutes', 'due', 'why', 'ready'],
  number: ['kind', 'area', 'name', 'amount', 'due', 'days', 'minutes', 'why', 'ready'],
}

/** Everything typed or picked so far, as it appears in the boxes. */
type Answers = {
  kind?: GoalKind
  name: string
  area?: Area
  target: string
  unit: string
  from: string
  steps: string[]
  /** Whether a habit has smaller tasks, and what they are. */
  hasHelpers?: 'yes' | 'no'
  helpers: string[]
  /** When to do each smaller task, in the same order. */
  plans: Plan[]
  routine: string
  plan: Plan
  minutes?: number | 'longer'
  /** How long, when it is longer than the ready-made times. */
  longer: string
  due: string
  why: string
}
const BLANK: Answers = { name: '', target: '', unit: '', from: '', steps: ['', '', ''], helpers: ['', ''], plans: [], routine: '', plan: { days: [] }, longer: '', due: '', why: '' }

/** The smaller tasks that were written, each with when to do it. */
const helpersOf = (a: Answers) =>
  a.kind !== 'keep' || a.hasHelpers !== 'yes' ? [] : a.helpers.map((s, i) => ({ i, text: s.trim(), plan: a.plans[i] ?? { days: [] } })).filter((h) => h.text)

const minutesOf = (a: Answers) => (a.minutes === 'longer' ? readDuration(a.longer) : (a.minutes ?? NaN))
const isDate = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d)

/** What is still missing from a step, or ''. */
function problemWith(step: StepId, a: Answers, today: string): string {
  switch (step) {
    case 'kind':
      return a.kind ? '' : 'Pick the one that fits best.'
    case 'name':
      return a.name.trim() ? '' : 'Write a few words first.'
    case 'area':
      return a.area ? '' : 'Pick a part of life.'
    case 'amount': {
      const target = readNumber(a.target)
      const from = a.from.trim() ? readNumber(a.from) : 0
      if (!Number.isFinite(target)) return 'Write the number you want to reach, like 1000.'
      if (!Number.isFinite(from)) return 'Write where you are now as a number, or leave it blank for 0.'
      return target === from ? "You're already there! Pick a number you haven't reached yet." : ''
    }
    case 'steps':
      return a.steps.some((s) => s.trim()) ? '' : 'Write at least one small step.'
    case 'helpers':
      if (!a.hasHelpers) return 'Pick yes or no.'
      return a.hasHelpers === 'no' || a.helpers.some((s) => s.trim()) ? '' : 'Write at least one, or pick no.'
    case 'days':
      if (helpersOf(a).length) return helpersOf(a).every((h) => repeats(h.plan)) ? '' : 'Pick when for each one. Any time in the week works too.'
      if (a.kind === 'finish' && !a.routine.trim() && !repeats(a.plan)) return ''
      if (a.kind !== 'keep' && !a.routine.trim()) return "Write what you'll do."
      return repeats(a.plan) ? '' : 'Pick at least one day, or any time in the week.'
    case 'minutes':
      if (!a.minutes) return 'Pick the closest one.'
      return minutesOf(a) ? '' : 'Write how long, like 90 minutes or 2 hours.'
    case 'due':
      return isDate(a.due) && a.due > today ? '' : 'Pick a day after today.'
    default:
      return ''
  }
}

function toGoal(a: Answers, today: string): Goal {
  const kind = a.kind ?? 'finish'
  const once = kind === 'finish' ? a.steps.filter((s) => s.trim()) : []
  const helpers = helpersOf(a)
  // A habit with no smaller tasks is its own task.
  const regular = helpers.length ? helpers : [{ text: (kind === 'keep' ? a.name : a.routine).trim(), plan: a.plan }]
  const tasks: Task[] = [
    ...once.map((s) => ({ id: newId(), text: s.trim(), days: [] })),
    ...regular.filter((r) => r.text && repeats(r.plan)).map((r) => ({ id: newId(), text: r.text, ...r.plan })),
  ]
  const from = readNumber(a.from) || 0
  // "$1,000" says what is being counted, even with that box left blank.
  // A money goal with no unit is taken to be dollars.
  const unit = a.unit.trim() || a.target.match(/[$€£]/)?.[0] || (a.area === 'Money' ? '$' : '')
  return {
    id: newId(),
    name: a.name.trim(),
    area: a.area ?? 'Health',
    kind,
    ...(kind === 'number' ? { amount: { from, now: from, target: readNumber(a.target), unit } } : {}),
    why: a.why.trim(),
    minutes: minutesOf(a) || 15,
    start: today,
    due: kind === 'keep' ? seasonEnd(today) : a.due,
    tasks,
    milestones: [],
  }
}

/** "About $96 a week", once there is a number and a date. */
function paceOf(a: Answers, today: string): string {
  if (a.kind !== 'number' || problemWith('amount', a, today) || problemWith('due', a, today)) return ''
  const { amount, due } = toGoal(a, today)
  const each = amount && pace(amount, amount.unit, due, today)
  return each ? `about ${each}` : ''
}

/** Ready-made finish dates. */
function dueOptions(today: string): [date: string, label: string][] {
  const inMonths = (n: number) => {
    const [y, m, d] = today.split('-').map(Number)
    // The last day of the month when it has no such day, like February 30.
    const last = new Date(y, m - 1 + n + 1, 0).getDate()
    return toDateString(new Date(y, m - 1 + n, Math.min(d, last), 12))
  }
  return [
    [inMonths(1), 'In a month'],
    [inMonths(3), 'In 3 months'],
    [inMonths(6), 'In 6 months'],
    [inMonths(12), 'In a year'],
  ]
}

/** Planting a goal, one question at a time. `id` is the question number from the address. */
export function Plant({ store, today, id }: { store: Store; today: string; id: string }) {
  const [a, setA] = useState<Answers>(BLANK)
  const [problem, setProblem] = useState('')
  /** Changing one answer from the last page comes straight back to it. */
  const [changing, setChanging] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  const steps = STEPS[a.kind ?? 'keep']
  // Never further than the first question without an answer.
  const firstGap = steps.findIndex((s) => problemWith(s, a, today))
  const furthest = firstGap < 0 ? steps.length - 1 : firstGap
  const index = Math.min(Math.max(0, (Number(id) || 1) - 1), furthest)
  const step = steps[index]

  // An address past the first gap would jump ahead as soon as that gap was filled.
  useEffect(() => {
    if (id && Number(id) !== index + 1) location.replace(`#/plant/${index + 1}`)
  }, [id, index])

  const shown = useRef(index)
  useEffect(() => {
    setProblem('')
    if (shown.current === index) return
    shown.current = index
    const box = form.current?.querySelector<HTMLElement>('input:not([type])') ?? form.current?.querySelector('h1')
    box?.focus()
    window.scrollTo(0, 0)
  }, [index])

  const set = (part: Partial<Answers>) => {
    setProblem('')
    setA((old) => ({ ...old, ...part }))
  }
  const go = (to: number) => {
    location.hash = `#/plant/${to + 1}`
  }

  function next(e: FormEvent) {
    e.preventDefault()
    const missing = problemWith(step, a, today)
    if (missing) return setProblem(missing)
    if (step !== 'ready') {
      if (changing) setChanging(false)
      return go(changing ? steps.length - 1 : index + 1)
    }
    const goal = toGoal(a, today)
    store.update((d) => ({ ...d, goals: [...d.goals, goal] }), `Planted ${goal.name}.`)
    // Replaced, so Back doesn't return to a finished quiz.
    location.replace('#/garden')
  }

  /** Enter goes to the next box on the page, if there is one, before the next question. */
  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return
    const boxes = [...e.currentTarget.querySelectorAll<HTMLInputElement>('input:not([type])')]
    const at = boxes.indexOf(e.target)
    if (at < 0 || at === boxes.length - 1) return
    e.preventDefault()
    boxes[at + 1].focus()
  }

  const each = paceOf(a, today)
  const choice = <T extends string | number>(name: string, value: T, picked: T | undefined, onPick: () => void, label: string, more = '') => (
    <label key={value} className="option">
      <input type="radio" name={name} checked={picked === value} onChange={onPick} />
      <strong>{label}</strong>
      {more && <span>{more}</span>}
    </label>
  )

  function question(): [title: string, hint: string, body: ReactNode] {
    switch (step) {
      case 'kind':
        return ['What kind of goal is it?', '', (
          <div className="options">{KIND_OPTIONS.map(([k, label, more]) => choice('kind', k, a.kind, () => set({ kind: k }), label, more))}</div>
        )]
      case 'name': {
        const [title, example] = NAMES[a.kind ?? 'keep']
        return [title, '', (
          <input aria-labelledby="question" aria-describedby="problem" maxLength={80} placeholder={example} value={a.name} onChange={(e) => set({ name: e.target.value })} />
        )]
      }
      case 'area':
        return ['Which part of life is it for?', 'Each one grows a different flower.', (
          <div className="options two">{AREAS.map((x) => choice('area', x, a.area, () => set({ area: x }), x, flowerName(x)))}</div>
        )]
      case 'amount':
        return ['What number do you want to reach?', '', (
          <>
            <label htmlFor="target">The number</label>
            <input id="target" inputMode="decimal" aria-describedby="problem" maxLength={15} placeholder="1000" value={a.target} onChange={(e) => set({ target: e.target.value })} />
            <label htmlFor="unit">What are you counting?</label>
            <input id="unit" maxLength={20} placeholder="$, books or miles" value={a.unit} onChange={(e) => set({ unit: e.target.value })} />
            <label htmlFor="from">Where are you now?</label>
            <input id="from" inputMode="decimal" maxLength={15} placeholder="0" value={a.from} onChange={(e) => set({ from: e.target.value })} />
          </>
        )]
      case 'steps':
        return ['What are the first few small steps?', "One shows up on Today at a time, in this order. You don't need to fill in all of them.", (
          <>
            {a.steps.map((s, i) => (
              <input key={i} aria-label={`Step ${i + 1}`} aria-describedby="problem" maxLength={120} placeholder={i < 2 ? TEMPLATES[a.area ?? 'Health'].steps[i] : ''} value={s}
                onChange={(e) => set({ steps: a.steps.map((x, j) => (j === i ? e.target.value : x)) })} />
            ))}
            <button type="button" className="link start" onClick={() => set({ steps: [...a.steps, ''] })}>
              Add another step
            </button>
          </>
        )]
      case 'helpers':
        return ['Are there any smaller tasks that would help?', 'For "eat healthier", that could be "cook dinner at home".', (
          <>
            <div className="options two">
              {choice('helpers', 'yes', a.hasHelpers, () => set({ hasHelpers: 'yes' }), 'Yes', 'Add a few small tasks')}
              {choice('helpers', 'no', a.hasHelpers, () => set({ hasHelpers: 'no' }), 'No', 'Just the goal itself')}
            </div>
            {a.hasHelpers === 'yes' && (
              <>
                {a.helpers.map((s, i) => (
                  <input key={i} aria-label={`Small task ${i + 1}`} aria-describedby="problem" autoFocus={i === 0} maxLength={120} placeholder={i ? 'Another one, if you like' : 'A small task'} value={s}
                    onChange={(e) => set({ helpers: a.helpers.map((x, j) => (j === i ? e.target.value : x)) })} />
                ))}
                <button type="button" className="link start" onClick={() => set({ helpers: [...a.helpers, ''] })}>
                  Add another task
                </button>
              </>
            )}
          </>
        )]
      case 'days':
        if (helpersOf(a).length)
          return ['When will you do each one?', "Pick days, or any time in the week if the day doesn't matter.", (
            <>
              {helpersOf(a).map((h) => (
                <div key={h.i}>
                  <p className="ask">{h.text}</p>
                  <DayPicker plan={h.plan} onChange={(plan) => set({ plans: a.helpers.map((_, j) => (j === h.i ? plan : (a.plans[j] ?? { days: [] }))) })} label={h.text} />
                </div>
              ))}
            </>
          )]
        if (a.kind === 'keep')
          return ['When will you do it?', "Pick days, or any time in the week if the day doesn't matter. It's fine to miss some.", (
            <DayPicker plan={a.plan} onChange={(plan) => set({ plan })} label="When" />
          )]
        return [
          a.kind === 'number' ? 'What will you do to get there?' : 'Will you do something for it every week?',
          a.kind === 'number' ? (each ? `You need ${each}. Pick something small you can repeat.` : 'Something small you can repeat.') : 'You can skip this if the steps are enough.',
          <>
            <input aria-labelledby="question" aria-describedby="problem" maxLength={120} placeholder={TEMPLATES[a.area ?? 'Health'].routine} value={a.routine} onChange={(e) => set({ routine: e.target.value })} />
            <p className="ask">When?</p>
            <DayPicker plan={a.plan} onChange={(plan) => set({ plan })} label="When" />
          </>,
        ]
      case 'minutes':
        return ['About how long will it take each time?', 'Small is good. You can always do more.', (
          <>
            <div className="options two">
              {QUICK_TIMES.map((m) => choice('minutes', m, a.minutes, () => set({ minutes: m }), durationText(m)))}
              {choice('minutes', 'longer', a.minutes, () => set({ minutes: 'longer' }), 'Longer')}
            </div>
            {a.minutes === 'longer' && (
              <>
                <label htmlFor="longer">How long?</label>
                <input id="longer" autoFocus aria-describedby="problem" maxLength={30} placeholder="90 minutes or 2 hours" value={a.longer} onChange={(e) => set({ longer: e.target.value })} />
              </>
            )}
          </>
        )]
      case 'due':
        return ['When do you want to get there?', '', (
          <>
            <div className="options two">{dueOptions(today).map(([date, label]) => choice('due', date, a.due, () => set({ due: date }), label, shortDate(date)))}</div>
            <label htmlFor="due">Or pick a day</label>
            <input id="due" type="date" min={addDays(today, 1)} aria-describedby="problem" value={a.due} onChange={(e) => set({ due: e.target.value })} />
            {each && <p className="pace" role="status">That's {each}.</p>}
          </>
        )]
      case 'why':
        return ['Why does it matter to you?', "You'll see this next to your goal when you need a reminder. You can skip it.", (
          <input aria-labelledby="question" maxLength={200} placeholder="I want to feel strong and calm" value={a.why} onChange={(e) => set({ why: e.target.value })} />
        )]
      case 'ready': {
        const goal = toGoal(a, today)
        const answers: Partial<Record<StepId, [label: string, value: string]>> = {
          kind: ['Kind', KIND_OPTIONS.find(([k]) => k === a.kind)?.[1] ?? ''],
          name: ['Goal', goal.name],
          area: ['Part of life', goal.area],
          amount: ['Number', goal.amount ? `${amountText(goal.amount.target, goal.amount.unit)}, starting from ${amountText(goal.amount.from, goal.amount.unit)}` : ''],
          steps: ['First steps', a.steps.filter((s) => s.trim()).join(', ')],
          helpers: ['Smaller tasks', a.hasHelpers === 'yes' ? a.helpers.filter((s) => s.trim()).join(', ') : 'None'],
          days: helpersOf(a).length
            ? ['When', helpersOf(a).map((h) => `${h.text}: ${when(h.plan)}`).join('. ')]
            : a.kind === 'keep'
              ? ['When', when(a.plan)]
              : ['Every week', repeats(a.plan) ? `${a.routine.trim()}: ${when(a.plan)}` : 'Nothing'],
          minutes: ['Each time', durationText(goal.minutes)],
          due: ['Finish by', isDate(a.due) ? shortDate(a.due) : ''],
          why: ['Why', goal.why || 'Skipped'],
        }
        return ['Ready to plant it?', each ? `That's ${each}. ${promise(goal)}` : promise(goal), (
          <ul className="lines answers">
            {steps.map((s, i) => {
              const answer = answers[s]
              return answer && (
                <li key={s}>
                  <span>
                    <span className="quiet">{answer[0]}</span>
                    {answer[1]}
                  </span>
                  <button type="button" className="link" aria-label={`Change ${answer[0]}`} onClick={() => { setChanging(true); go(i) }}>
                    Change
                  </button>
                </li>
              )
            })}
          </ul>
        )]
      }
    }
  }

  const [title, hint, body] = question()
  const skippable = (step === 'why' && !a.why.trim()) || (step === 'days' && a.kind === 'finish' && !a.routine.trim() && !repeats(a.plan))
  return (
    <main className="split reverse">
      <form ref={form} className="main form quiz" onSubmit={next} onKeyDown={onKeyDown} noValidate>
        <div className="quiz-top">
          <span className="bar plum-bar" aria-hidden="true">
            {/* How long the quiz is depends on the first answer. */}
            <span style={{ width: `${(a.kind ? index / (steps.length - 1) : 0) * 100}%` }} />
          </span>
          {a.kind && step !== 'ready' && (
            <span className="quiet">
              {index + 1} of {steps.length - 1}
            </span>
          )}
        </div>
        <h1 id="question" tabIndex={-1}>
          {title}
        </h1>
        {hint && <p>{hint}</p>}
        {body}
        <p id="problem" className="problem" role="alert">
          {problem}
        </p>
        <div className="quiz-buttons">
          {index > 0 && !changing && (
            <button type="button" className="button outline" onClick={() => go(index - 1)}>
              Back
            </button>
          )}
          <button className="button plum">{step === 'ready' ? 'Plant it' : changing ? 'Done' : skippable ? 'Skip' : 'Next'}</button>
        </div>
      </form>
      <aside className={`side moss preview${step === 'area' || step === 'ready' ? '' : ' wide-only'}`}>
        <img src={PHOTOS[a.area ?? 'Health'].src} style={{ objectPosition: PHOTOS[a.area ?? 'Health'].position }} alt={a.area ? flowerName(a.area) : ''} />
        <h2>{a.area ? flowerName(a.area) : 'What will you grow?'}</h2>
        <p>{a.area ? a.name.trim() : 'Your flower depends on your answers'}</p>
        <Flower area={a.area ?? 'Health'} p={a.area ? 1 : 0.02} />
      </aside>
    </main>
  )
}
