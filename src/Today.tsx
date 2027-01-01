import { useState, type FormEvent } from 'react'
import lily from './assets/lily-hero.webp'
import { longDate } from './dates'
import { durationText } from './duration'
import { Flower } from './flowers'
import { bloomMessage, progress, stage, status, todayTasks, toggleTask, type TodayTask } from './goals'
import { newId, type Store } from './store'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

export function Today({ store, today }: { store: Store; today: string }) {
  const { data } = store
  const tasks = todayTasks(data, today)
  const done = tasks.filter((t) => t.done).length
  const left = tasks.length - done
  const [picked, setPicked] = useState('')
  const [text, setText] = useState('')

  const suggested = tasks.find((t) => t.goal && !t.done) ?? tasks.find((t) => t.goal)
  const focus = data.goals.find((g) => g.id === picked) ?? data.goals.find((g) => g.id === suggested?.goal) ?? data.goals[0]
  const p = focus ? progress(focus, data.days) : 0

  function toggle(task: TodayTask) {
    if (task.goal) setPicked(task.goal)
    store.update((d) => toggleTask(d, today, task), bloomMessage(data, toggleTask(data, today, task), task.goal))
  }

  function add(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    store.update((d) => ({ ...d, extras: [...d.extras, { id: newId(), text: text.trim(), minutes: 10, added: today }] }))
    setText('')
  }

  function removeExtra(task: TodayTask) {
    store.update((d) => ({ ...d, extras: d.extras.filter((x) => x.id !== task.id) }), `Removed ${task.text}.`, true)
  }

  const headline = !data.goals.length
    ? 'Your garden is ready'
    : !tasks.length
      ? 'Nothing due today'
      : left
        ? `${WORDS[left] ?? left} small thing${left === 1 ? '' : 's'} left today`
        : 'All done for today'
  const line = !data.goals.length
    ? 'Plant your first goal and it will start as a seedling.'
    : !tasks.length
      ? 'A rest day. Your flowers will be here tomorrow.'
      : left
        ? 'Finish a task and its flower grows a little.'
        : 'Everything got some care. Enjoy the rest of your day.'

  return (
    <main>
      <section className="hero">
        <div className="hero-text">
          <p className="date">
            {longDate(today)}
            {store.firstName && `. Hello, ${store.firstName}`}
          </p>
          <h1>{headline}</h1>
          <p>{line}</p>
          {!data.goals.length && (
            <a className="button pink" href="#/plant">
              Plant a goal
            </a>
          )}
          {tasks.length > 0 && (
            <div className="day-bar">
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${(done / tasks.length) * 100}%` }} />
              </span>
              <strong>
                {done} of {tasks.length}
              </strong>
            </div>
          )}
        </div>
        <div className="hero-photo">
          <img src={lily} alt="" />
        </div>
      </section>
      <div className="columns page">
        <section className="wide">
          <h2>Today</h2>
          <ul className="tasks">
            {tasks.map((t) => (
              <li key={t.id}>
                <label>
                  <input type="checkbox" checked={t.done} onChange={() => toggle(t)} />
                  <span className="task-text">
                    <strong>{t.text}</strong>
                    {t.from !== t.text && <span>{t.from}</span>}
                  </span>
                  <span className="quiet">{durationText(t.minutes)}</span>
                </label>
                {data.goals.some((g) => g.id === t.goal && g.amount) && (
                  <a className="link" href={`#/goals/${t.goal}`}>
                    Update number
                  </a>
                )}
                {!t.goal && !t.done && (
                  <button className="link" onClick={() => removeExtra(t)} aria-label={`Remove ${t.text}`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <form className="add" onSubmit={add}>
            <input
              id="extra"
              aria-label="Quick to-do to add to today"
              placeholder="Add a quick to-do"
              maxLength={120}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="button plum">Add</button>
          </form>
        </section>
        {focus && (
          <a className="card pink-card" href={`#/goals/${focus.id}`}>
            <h2>{stage(p)}</h2>
            <span>{focus.name}</span>
            <Flower area={focus.area} p={p} ground />
            <strong>{status(focus, data.days)}</strong>
          </a>
        )}
      </div>
    </main>
  )
}
