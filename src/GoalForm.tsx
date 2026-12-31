import { useState, type FormEvent } from 'react'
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
        tasks: starters('Health'),
        milestones: [],
      },
  )
  /** Suggested tasks follow the chosen area until one of them is changed. */
  const [touched, setTouched] = useState(!!goal)
  const [problem, setProblem] = useState('')

  const set = (part: Partial<Goal>) => {
    setProblem('')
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
    if (!tidy.name) return setProblem('Give your goal a name.')
    if (!validDates) return setProblem('Choose a finish date that is after the day you planted this goal.')
    if (!tidy.tasks.length) return setProblem('Add at least one small task.')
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
      <form className="main form" onSubmit={save}>
        <h1>{goal ? 'Edit goal' : 'Plant a goal'}</h1>
        <label htmlFor="name">What do you want to do?</label>
        <input id="name" maxLength={80} placeholder="Learn to swim laps" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        <label htmlFor="why">Why does it matter to you?</label>
        <input id="why" maxLength={200} placeholder="I want to feel strong and calm" value={draft.why} onChange={(e) => set({ why: e.target.value })} />
        <fieldset>
          <legend>Which part of life is it?</legend>
          {AREAS.map((area) => (
            <label key={area} className="pill">
              <input
                type="radio"
                name="area"
                checked={draft.area === area}
                onChange={() => set({ area, ...(touched ? {} : { tasks: starters(area) }) })}
              />
              {area}
            </label>
          ))}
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
        <input id="due" type="date" min={draft.start} value={draft.due} onChange={(e) => set({ due: e.target.value })} />

        <h2>Small tasks</h2>
        <p className="quiet">These show up on Today. Pick days for anything you want to repeat, or leave them off to do it once.</p>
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
        <button type="button" className="button outline" onClick={() => setTasks([...draft.tasks, { id: newId(), text: '', days: [] }])}>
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

        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <button className="button plum full">{goal ? 'Save changes' : 'Plant it'}</button>
      </form>
      <aside className="side moss preview">
        <img src={PHOTOS[draft.area].src} style={{ objectPosition: PHOTOS[draft.area].position }} alt={KINDS[draft.area]} />
        <h2>{KINDS[draft.area][0].toUpperCase() + KINDS[draft.area].slice(1)}</h2>
        <p>{validDates && tidy.tasks.length ? `Full bloom after ${target(tidy)} small tasks` : 'What this goal looks like in full bloom'}</p>
        <Flower area={draft.area} p={1} />
      </aside>
    </main>
  )
}
