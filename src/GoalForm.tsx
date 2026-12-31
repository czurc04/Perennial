import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Flower, KINDS } from './flowers'
import { TEMPLATES, target } from './goals'
import { PHOTOS } from './photos'
import { newId, type Store } from './store'
import { AREAS, type Area, type Goal, type Task } from './types'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MINUTES = [5, 15, 30, 60]

const starters = (area: Area): Task[] => [
  ...TEMPLATES[area].steps.map((text) => ({ id: newId(), text, days: [] })),
  { id: newId(), text: TEMPLATES[area].routine, days: [1, 3, 5] },
]

/** The end of this year, or of next year when this one is nearly over. */
const defaultDue = (today: string) => `${Number(today.slice(0, 4)) + (today.slice(5, 7) === '12' ? 1 : 0)}-12-31`

type Problems = { name?: string; area?: string; due?: string; tasks?: string }

/** Enter moves to the next box, so a goal is only ever planted with the button. */
function moveOn(e: KeyboardEvent<HTMLFormElement>) {
  const from = e.target
  if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(from instanceof HTMLInputElement)) return
  e.preventDefault()
  const boxes = [...e.currentTarget.elements].filter((x) => x instanceof HTMLInputElement)
  boxes.slice(boxes.indexOf(from) + 1).find((x) => x.type !== 'radio' || x.name !== from.name)?.focus()
}

const Problem = ({ id, text }: { id: string; text?: string }) =>
  text ? (
    <p id={id} className="problem">
      {text}
    </p>
  ) : null

export function GoalForm({ store, today, goal }: { store: Store; today: string; goal?: Goal }) {
  const [draft, setDraft] = useState<Goal>(
    () =>
      goal ?? {
        id: newId(),
        name: '',
        area: 'Health',
        why: '',
        minutes: 15,
        start: today,
        due: defaultDue(today),
        tasks: [],
        milestones: [],
      },
  )
  /** A new goal has no part of life until one is picked. */
  const [picked, setPicked] = useState(!!goal)
  /** Suggested tasks follow the chosen area until one of them is changed. */
  const [touched, setTouched] = useState(!!goal)
  const [problems, setProblems] = useState<Problems>({})

  const set = (part: Partial<Goal>) => {
    // Fixing one part clears only its own message.
    setProblems((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !(k in part))))
    setDraft((d) => ({ ...d, ...part }))
  }
  const setTasks = (tasks: Task[]) => {
    setTouched(true)
    set({ tasks })
  }
  const editTask = (id: string, part: Partial<Task>) =>
    setTasks(draft.tasks.map((t) => (t.id === id ? { ...t, ...part } : t)))

  const tidy: Goal = {
    ...draft,
    name: draft.name.trim(),
    why: draft.why.trim(),
    tasks: draft.tasks.map((t) => ({ ...t, text: t.text.trim() })).filter((t) => t.text),
    milestones: draft.milestones.map((m) => ({ ...m, text: m.text.trim() })).filter((m) => m.text),
  }
  const validDates = /^\d{4}-\d\d-\d\d$/.test(tidy.due) && tidy.due >= tidy.start

  function save(e: FormEvent) {
    e.preventDefault()
    const found: Problems = {}
    if (!tidy.name) found.name = 'Write what you want to do.'
    if (!picked) found.area = 'Pick a part of life.'
    if (!validDates) found.due = 'Choose a finish date after the day you planted this goal.'
    if (!tidy.tasks.length) found.tasks = 'Add at least one small task.'
    setProblems(found)
    const first = (['name', 'area', 'due', 'tasks'] as const).find((k) => found[k])
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    store.update(
      (d) => ({
        ...d,
        goals: goal ? d.goals.map((g) => (g.id === goal.id ? tidy : g)) : [...d.goals, tidy],
      }),
      goal ? 'Changes saved.' : `Planted ${tidy.name}. Its first task is on Today.`,
    )
    location.hash = goal ? `#/goals/${goal.id}` : '#/garden'
  }

  return (
    <main className="split reverse">
      <form className="main form" onSubmit={save} onKeyDown={moveOn} noValidate>
        <h1>{goal ? 'Edit goal' : 'Plant a goal'}</h1>
        <label htmlFor="name">What do you want to do?</label>
        <input id="name" aria-invalid={!!problems.name} aria-describedby="name-problem" maxLength={80} placeholder="Learn to swim laps" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        <Problem id="name-problem" text={problems.name} />
        <label htmlFor="why">Why does it matter to you? (optional)</label>
        <input id="why" maxLength={200} placeholder="I want to feel strong and calm" value={draft.why} onChange={(e) => set({ why: e.target.value })} />
        <fieldset aria-describedby="area-problem">
          <legend>Which part of life is it?</legend>
          {AREAS.map((area, i) => (
            <label key={area} className="pill">
              <input
                id={i ? undefined : 'area'}
                type="radio"
                name="area"
                checked={picked && draft.area === area}
                onChange={() => {
                  setPicked(true)
                  set({ area, ...(touched ? {} : { tasks: starters(area) }) })
                }}
              />
              {area}
            </label>
          ))}
          <Problem id="area-problem" text={problems.area} />
        </fieldset>
        <fieldset>
          <legend>How much time on a normal day?</legend>
          {MINUTES.map((m) => (
            <label key={m} className="pill">
              <input type="radio" name="minutes" checked={draft.minutes === m} onChange={() => set({ minutes: m })} />
              {m} minutes
            </label>
          ))}
        </fieldset>
        <label htmlFor="due">When do you want to finish?</label>
        <input id="due" type="date" aria-invalid={!!problems.due} aria-describedby="due-problem" min={draft.start} value={draft.due} onChange={(e) => set({ due: e.target.value })} />
        <Problem id="due-problem" text={problems.due} />

        <h2>Small tasks</h2>
        <p className="quiet">These show up on Today. Pick days for anything you want to repeat, or leave them off to do it once.</p>
        {!picked && !draft.tasks.length && <p>Pick a part of life and you'll get a few ideas to start with.</p>}
        {draft.tasks.map((t, i) => (
          <div key={t.id} className="task-edit">
            <div className="row">
              <input aria-label={`Task ${i + 1}`} maxLength={120} value={t.text} onChange={(e) => editTask(t.id, { text: e.target.value })} />
              <button type="button" className="link" aria-label={`Remove task ${i + 1}`} onClick={() => setTasks(draft.tasks.filter((x) => x.id !== t.id))}>
                Remove
              </button>
            </div>
            <div className="days" role="group" aria-label={`Days for task ${i + 1}`}>
              {DAYS.map((day, d) => (
                <button
                  key={day}
                  type="button"
                  aria-label={day}
                  aria-pressed={t.days.includes(d)}
                  onClick={() => editTask(t.id, { days: t.days.includes(d) ? t.days.filter((x) => x !== d) : [...t.days, d].sort() })}
                >
                  {day[0]}
                </button>
              ))}
              <span className="quiet">{t.days.length ? 'Repeats' : 'Once'}</span>
            </div>
          </div>
        ))}
        <Problem id="tasks-problem" text={problems.tasks} />
        <button id="tasks" type="button" className="button outline" aria-describedby="tasks-problem" onClick={() => setTasks([...draft.tasks, { id: newId(), text: '', days: [] }])}>
          Add a task
        </button>

        <h2>Milestones</h2>
        <p className="quiet">Bigger moments to celebrate along the way. You can skip these.</p>
        {draft.milestones.map((m, i) => (
          <div key={m.id} className="row">
            <input
              aria-label={`Milestone ${i + 1}`}
              maxLength={120}
              value={m.text}
              onChange={(e) => set({ milestones: draft.milestones.map((x) => (x.id === m.id ? { ...x, text: e.target.value } : x)) })}
            />
            <button type="button" className="link" aria-label={`Remove milestone ${i + 1}`} onClick={() => set({ milestones: draft.milestones.filter((x) => x.id !== m.id) })}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="button outline" onClick={() => set({ milestones: [...draft.milestones, { id: newId(), text: '', reached: '' }] })}>
          Add a milestone
        </button>

        {Object.keys(problems).length > 0 && (
          <p className="problem" role="alert">
            Almost there! Fill in the parts marked above.
          </p>
        )}
        <button className="button plum full">{goal ? 'Save changes' : 'Plant it'}</button>
      </form>
      <aside className="side moss preview">
        <img src={PHOTOS[draft.area].src} style={{ objectPosition: PHOTOS[draft.area].position }} alt={KINDS[draft.area]} />
        <h2>{picked ? KINDS[draft.area][0].toUpperCase() + KINDS[draft.area].slice(1) : 'What will you grow?'}</h2>
        <p>{!picked ? 'Pick a part of life to see its flower' : validDates && tidy.tasks.length ? `Full bloom after ${target(tidy)} small tasks` : 'What this goal looks like in full bloom'}</p>
        <Flower area={draft.area} p={picked ? 1 : 0.02} />
      </aside>
    </main>
  )
}
