import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { DayPicker } from './DayPicker'
import { QUICK_TIMES, durationText, readDuration } from './duration'
import { Flower, flowerName } from './flowers'
import { promise, readNumber, repeats, seasonEnd } from './goals'
import { PHOTOS } from './photos'
import { KIND_OPTIONS } from './Plant'
import { newId, type Store } from './store'
import { AREAS, type Goal, type Task } from './types'


type Problems = { name?: string; amount?: string; longer?: string; due?: string; tasks?: string }

/** Enter moves to the next box, so a goal is only ever saved with the button. */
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

export function GoalForm({ store, goal }: { store: Store; goal: Goal }) {
  const [draft, setDraft] = useState<Goal>(goal)
  const kind = draft.kind ?? 'finish'
  const [amount, setAmountText] = useState({
    target: goal.amount ? String(goal.amount.target) : '',
    unit: goal.amount?.unit ?? '',
    from: goal.amount ? String(goal.amount.from) : '',
  })
  /** The typed length of time, or null when a ready-made one is picked. */
  const [longer, setLonger] = useState(QUICK_TIMES.includes(goal.minutes) ? null : durationText(goal.minutes))
  const [problems, setProblems] = useState<Problems>({})

  const set = (part: Partial<Goal>) => {
    // Fixing one part clears only its own message.
    setProblems((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !(k in part))))
    setDraft((d) => ({ ...d, ...part }))
  }
  const setAmount = (part: Partial<typeof amount>) => {
    setProblems(({ amount: _, ...rest }) => rest)
    setAmountText((x) => ({ ...x, ...part }))
  }
  const pickTime = (typed: string | null, minutes = draft.minutes) => {
    setProblems(({ longer: _, ...others }) => others)
    setLonger(typed)
    setDraft((d) => ({ ...d, minutes }))
  }
  const setTasks = (tasks: Task[]) => set({ tasks })
  const editTask = (task: Task) => setTasks(draft.tasks.map((t) => (t.id === task.id ? task : t)))

  const target = readNumber(amount.target)
  const from = amount.from.trim() ? readNumber(amount.from) : 0
  const validAmount = Number.isFinite(target) && Number.isFinite(from) && target !== from
  const { amount: saved, ...rest } = draft
  const tidy: Goal = {
    ...rest,
    kind,
    minutes: longer === null ? draft.minutes : readDuration(longer),
    // Moving the start keeps the progress made since, unless nothing has been logged yet.
    ...(kind === 'number' && validAmount
      ? { amount: { from, target, unit: amount.unit.trim(), now: saved && saved.now !== saved.from ? saved.now : from } }
      : {}),
    due: kind === 'keep' ? seasonEnd(draft.start) : draft.due,
    name: draft.name.trim(),
    why: draft.why.trim(),
    tasks: draft.tasks
      // A habit that is its own task is renamed along with the goal.
      .map((t) => ({ ...t, text: t.text === goal.name && draft.name.trim() ? draft.name.trim() : t.text.trim() }))
      .filter((t) => t.text),
    milestones: draft.milestones.map((m) => ({ ...m, text: m.text.trim() })).filter((m) => m.text),
  }
  const validDates = /^\d{4}-\d\d-\d\d$/.test(tidy.due) && tidy.due >= tidy.start

  function save(e: FormEvent) {
    e.preventDefault()
    const found: Problems = {}
    if (!tidy.name) found.name = 'Write what you want to do.'
    if (kind === 'number' && !validAmount) found.amount = 'Write two different numbers: where you started and where you want to get to.'
    if (!tidy.minutes) found.longer = 'Write how long, like 90 minutes or 2 hours.'
    if (!validDates) found.due = 'Choose a finish date after the day you planted this goal.'
    if (!tidy.tasks.length) found.tasks = 'Add at least one small task.'
    else if (kind === 'keep' && !tidy.tasks.some(repeats)) found.tasks = 'Pick when to do at least one task, so it keeps coming back.'
    setProblems(found)
    const first = (['name', 'amount', 'longer', 'due', 'tasks'] as const).find((k) => found[k])
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    store.update((d) => ({ ...d, goals: d.goals.map((g) => (g.id === goal.id ? tidy : g)) }), 'Changes saved.')
    location.hash = `#/goals/${goal.id}`
  }

  return (
    <main className="split reverse">
      <form className="main form" onSubmit={save} onKeyDown={moveOn} noValidate>
        <h1>Edit goal</h1>
        <label htmlFor="name">What do you want to do?</label>
        <input id="name" aria-invalid={!!problems.name} aria-describedby="name-problem" maxLength={80} placeholder="Learn to swim laps" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        <Problem id="name-problem" text={problems.name} />
        <label htmlFor="why">Why does it matter to you? (optional)</label>
        <input id="why" maxLength={200} placeholder="I want to feel strong and calm" value={draft.why} onChange={(e) => set({ why: e.target.value })} />
        <fieldset>
          <legend>What kind of goal is it?</legend>
          {KIND_OPTIONS.map(([k, label]) => (
            <label key={k} className="pill">
              <input type="radio" name="kind" checked={kind === k} onChange={() => set({ kind: k })} />
              {label}
            </label>
          ))}
        </fieldset>
        {kind === 'number' && (
          <>
            <label htmlFor="amount">What number do you want to reach?</label>
            <input id="amount" inputMode="decimal" maxLength={15} aria-invalid={!!problems.amount} aria-describedby="amount-problem" value={amount.target} onChange={(e) => setAmount({ target: e.target.value })} />
            <Problem id="amount-problem" text={problems.amount} />
            <label htmlFor="unit">What are you counting?</label>
            <input id="unit" maxLength={20} placeholder="$, books or miles" value={amount.unit} onChange={(e) => setAmount({ unit: e.target.value })} />
            <label htmlFor="from">Where did you start?</label>
            <input id="from" inputMode="decimal" maxLength={15} placeholder="0" value={amount.from} onChange={(e) => setAmount({ from: e.target.value })} />
          </>
        )}
        <fieldset>
          <legend>Which part of life is it?</legend>
          {AREAS.map((area) => (
            <label key={area} className="pill">
              <input type="radio" name="area" checked={draft.area === area} onChange={() => set({ area })} />
              {area}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>About how long each time?</legend>
          {QUICK_TIMES.map((m) => (
            <label key={m} className="pill">
              <input type="radio" name="minutes" checked={longer === null && draft.minutes === m} onChange={() => pickTime(null, m)} />
              {durationText(m)}
            </label>
          ))}
          <label className="pill">
            <input type="radio" name="minutes" checked={longer !== null} onChange={() => pickTime('')} />
            Longer
          </label>
        </fieldset>
        {longer !== null && (
          <>
            <label htmlFor="longer">How long?</label>
            <input id="longer" maxLength={30} placeholder="90 minutes or 2 hours" aria-invalid={!!problems.longer} aria-describedby="longer-problem" value={longer} onChange={(e) => pickTime(e.target.value)} />
            <Problem id="longer-problem" text={problems.longer} />
          </>
        )}
        {kind !== 'keep' && (
          <>
            <label htmlFor="due">When do you want to finish?</label>
            <input id="due" type="date" aria-invalid={!!problems.due} aria-describedby="due-problem" min={draft.start} value={draft.due} onChange={(e) => set({ due: e.target.value })} />
            <Problem id="due-problem" text={problems.due} />
          </>
        )}

        <h2>Small tasks</h2>
        <p className="quiet">These show up on Today. Pick days for anything you want to repeat, or any time in the week if the day doesn't matter. Leave them off to do it once.</p>
        {draft.tasks.map((t, i) => (
          <div key={t.id} className="task-edit">
            <div className="row">
              <input aria-label={`Task ${i + 1}`} maxLength={120} value={t.text} onChange={(e) => editTask({ ...t, text: e.target.value })} />
              <button type="button" className="link" aria-label={`Remove task ${i + 1}`} onClick={() => setTasks(draft.tasks.filter((x) => x.id !== t.id))}>
                Remove
              </button>
            </div>
            <DayPicker plan={t} onChange={(plan) => editTask({ id: t.id, text: t.text, ...plan })} label={`When to do task ${i + 1}`} note={repeats(t) ? 'Repeats' : 'Once'} />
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
        <button className="button plum full">Save changes</button>
      </form>
      <aside className="side moss preview">
        <img src={PHOTOS[draft.area].src} style={{ objectPosition: PHOTOS[draft.area].position }} alt={flowerName(draft.area)} />
        <h2>{flowerName(draft.area)}</h2>
        <p>{validDates && tidy.tasks.length && (kind !== 'number' || validAmount) ? promise(tidy) : ''}</p>
        <Flower area={draft.area} p={1} />
      </aside>
    </main>
  )
}
