import { useEffect, useRef } from 'react'
import { shortDate } from './dates'
import { Flower } from './flowers'
import { doneCount, percent, progress, stage, target } from './goals'
import type { Store } from './store'
import type { Goal } from './types'

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const when = (days: number[]) =>
  !days.length ? 'Once' : days.length === 7 ? 'Every day' : [...days].sort().map((d) => SHORT[d]).join(', ')

export function Goals({ store, today, id }: { store: Store; today: string; id: string }) {
  const { data } = store
  const detail = useRef<HTMLElement>(null)
  const goal = data.goals.find((g) => g.id === id) ?? data.goals[0]

  // On a phone the details sit below the list, so bring them into view.
  useEffect(() => {
    if (!id) return
    if (window.innerWidth < 860) detail.current?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [id])

  if (!goal)
    return (
      <main className="page">
        <h1>Goals</h1>
        <p className="gap">You haven't planted anything yet.</p>
        <a className="button plum" href="#/plant">
          Plant a goal
        </a>
      </main>
    )

  const p = progress(goal, data.days)
  const everDone = new Set(data.days.flatMap((d) => d.done.map((x) => x.task)))

  const reach = (milestone: string) =>
    store.update((d) => ({
      ...d,
      goals: d.goals.map((g) =>
        g.id !== goal.id
          ? g
          : { ...g, milestones: g.milestones.map((m) => (m.id === milestone ? { ...m, reached: m.reached ? '' : today } : m)) },
      ),
    }))

  function remove(g: Goal) {
    store.update((d) => ({ ...d, goals: d.goals.filter((x) => x.id !== g.id) }), `Deleted ${g.name}.`, true)
    location.hash = '#/goals'
  }

  return (
    <main className="split">
      <section className="side">
        <h1>Goals</h1>
        {data.goals.map((g) => {
          const q = progress(g, data.days)
          return (
            <a key={g.id} className="goal-row" href={`#/goals/${g.id}`} aria-current={g.id === goal.id ? 'true' : undefined}>
              <span className="goal-name">
                <strong>{g.name}</strong>
                <strong>{percent(q)}</strong>
              </span>
              <span>{g.area}</span>
              <span className="bar plum-bar" aria-hidden="true">
                <span style={{ width: percent(q) }} />
              </span>
            </a>
          )
        })}
      </section>
      <section className="main moss" ref={detail}>
        <h2 className="big">{goal.name}</h2>
        {goal.why && <p className="why">{goal.why}</p>}
        <div className="columns">
          <div className="card pink-card portrait">
            <Flower area={goal.area} p={p} ground label={`${goal.name}: ${stage(p)}`} />
          </div>
          <div className="wide">
            <p className="count">
              {stage(p)}. {doneCount(goal, data.days)} of {target(goal)} small tasks done
            </p>
            <p>Finish by {shortDate(goal.due)}</p>
            <h3>Small tasks</h3>
            <ul className="lines">
              {goal.tasks.map((t) => (
                <li key={t.id}>
                  <span className={!t.days.length && everDone.has(t.id) ? 'struck' : ''}>{t.text}</span>
                  <span>{when(t.days)}</span>
                </li>
              ))}
            </ul>
            {goal.milestones.length > 0 && (
              <>
                <h3>Milestones</h3>
                <ul className="lines">
                  {goal.milestones.map((m) => (
                    <li key={m.id}>
                      <label>
                        <input type="checkbox" checked={!!m.reached} onChange={() => reach(m.id)} />
                        {m.text}
                      </label>
                      {m.reached && <span>{shortDate(m.reached)}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="actions">
              <a className="button plum" href={`#/edit/${goal.id}`}>
                Edit goal
              </a>
              <button className="button outline" onClick={() => remove(goal)}>
                Delete goal
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
