import { useState, type FormEvent } from 'react'
import lily from './assets/lily-hero.webp'
import { addDays, daysBetween, longDate, parseDate, weekStart } from './dates'
import { durationText } from './duration'
import { Flower } from './flowers'
import { amountText, bloomMessage, firstDay, logAmount, progress, readNumber, stage, status, todayTasks, toggleTask, weekTasks, type TodayTask } from './goals'
import { newId, type Store } from './store'
import type { Amount } from './types'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** Asks how much a finished task added to its number. */
function AddAmount({ amount, onAdd, onSkip }: { amount: Amount; onAdd: (n: number) => void; onSkip: () => void }) {
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const money = /^[$€£]$/.test(amount.unit)
  function save(e: FormEvent) {
    e.preventDefault()
    const n = readNumber(text)
    if (!(n > 0)) return setProblem('Write a number, like 25.')
    onAdd(n)
  }
  return (
    <form className="add-amount" onSubmit={save} noValidate>
      <label htmlFor="added">{money ? 'Nice! How much did you save?' : `Nice! How many${amount.unit ? ` ${amount.unit}` : ''}?`}</label>
      <div className="row">
        <input id="added" autoFocus inputMode="decimal" maxLength={15} placeholder={money ? `${amount.unit}0` : '0'} aria-describedby="added-problem" value={text} onChange={(e) => { setProblem(''); setText(e.target.value) }} />
        <button className="button plum">Add</button>
        <button type="button" className="link" onClick={onSkip}>
          Skip
        </button>
      </div>
      <p id="added-problem" className="problem" role="alert">
        {problem}
      </p>
    </form>
  )
}

/** The day's tasks. `date` is today, or a past day being filled in. */
export function Today({ store, today, date }: { store: Store; today: string; date: string }) {
  const { data } = store
  const past = date < today
  const tasks = todayTasks(data, date)
  const weekly = weekTasks(data, date)
  const weeklyLeft = weekly.filter((t) => !t.done).length
  const done = tasks.filter((t) => t.done).length
  const left = tasks.length - done
  const [picked, setPicked] = useState('')
  const [text, setText] = useState('')
  /** The finished task being asked about. */
  const [asking, setAsking] = useState('')

  const suggested = [...tasks, ...weekly].find((t) => t.goal && !t.done) ?? [...tasks, ...weekly].find((t) => t.goal)
  const focus = data.goals.find((g) => g.id === picked) ?? data.goals.find((g) => g.id === suggested?.goal) ?? data.goals[0]
  const p = focus ? progress(focus, data.days) : 0

  const amountFor = (task: TodayTask) => data.goals.find((g) => g.id === task.goal)?.amount
  /** Numbers that go down, like a mile time, are updated on the goal's page instead. */
  const countsUp = (task: TodayTask) => {
    const amount = amountFor(task)
    return !!amount && amount.target > amount.from
  }

  function addAmount(task: TodayTask, n: number, on: string) {
    const next = logAmount(data, on, task, n)
    const amount = next.goals.find((g) => g.id === task.goal)?.amount
    setAsking('')
    store.update(
      (d) => logAmount(d, on, task, n),
      bloomMessage(data, next, task.goal) || (amount ? `Added. You're at ${amountText(amount.now, amount.unit)}.` : ''),
    )
  }

  function toggle(task: TodayTask, on: string) {
    if (task.goal) setPicked(task.goal)
    setAsking(!task.done && countsUp(task) ? task.id : '')
    store.update((d) => toggleTask(d, on, task), bloomMessage(data, toggleTask(data, on, task), task.goal))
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
      ? weeklyLeft
        ? `You still have ${weeklyLeft === 1 ? 'one thing' : `${weeklyLeft} things`} for this week, whenever you like.`
        : 'A rest day. Your flowers will be here tomorrow.'
      : left
        ? 'Finish a task and its flower grows a little.'
        : 'Everything got some care. Enjoy the rest of your day.'

  const dayLink = (to: string) => (to === today ? '#/' : `#/day/${to}`)
  const first = firstDay(data, today)
  // Weeks are counted back from today, so the days stay put while picking between them.
  const weekEnd = addDays(today, -7 * Math.floor(daysBetween(date, today) / 7))
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekEnd, i - 6))
  const jump = (to: string) => dayLink(to < first ? first : to > today ? today : to)
  const look = (d: string) => {
    const day = data.days.find((x) => x.date === d)
    return !day ? '' : day.done.length >= day.of ? ' all' : ' some'
  }

  /** `on` is the day it counts toward, which for a weekly task may be earlier in the week. */
  const row = (t: TodayTask, on = date) => (
    <li key={t.id}>
      <label>
        <input type="checkbox" checked={t.done} onChange={() => toggle(t, on)} />
        <span className="task-text">
          <strong>{t.text}</strong>
          {t.from !== t.text && <span>{t.from}</span>}
          {t.done && on !== date && <span>Done {parseDate(on).toLocaleDateString('en-US', { weekday: 'long' })}</span>}
          {t.added !== undefined && <span>Added {amountText(t.added, amountFor(t)?.unit ?? '')}</span>}
        </span>
        <span className="quiet">{durationText(t.minutes)}</span>
      </label>
      {t.done && countsUp(t) && asking !== t.id ? (
        <button className="link" onClick={() => setAsking(t.id)}>
          {t.added === undefined ? 'Add amount' : 'Change'}
        </button>
      ) : (
        amountFor(t) &&
        asking !== t.id && (
          <a className="link" href={`#/goals/${t.goal}`}>
            Update number
          </a>
        )
      )}
      {asking === t.id && t.done && <AddAmount amount={amountFor(t)!} onAdd={(n) => addAmount(t, n, on)} onSkip={() => setAsking('')} />}
      {!t.goal && !t.done && (
        <button className="link" onClick={() => removeExtra(t)} aria-label={`Remove ${t.text}`}>
          Remove
        </button>
      )}
    </li>
  )

  return (
    <main>
      <section className={`hero${past ? ' past' : ''}`}>
        <div className="hero-text">
          {past ? (
            <nav className="week" aria-label="Days">
              {week[0] > first ? (
                <a className="week-step" href={jump(addDays(date, -7))} aria-label="Week before">
                  ‹
                </a>
              ) : (
                <span className="week-step" />
              )}
              {week.map((d) => {
                const inside = (
                  <>
                    <span>{d === today ? 'Today' : parseDate(d).toLocaleDateString('en-US', { weekday: 'short' })}</span>
                    <strong>{Number(d.slice(8))}</strong>
                    <i className={`dot${look(d)}`} />
                  </>
                )
                return d < first ? (
                  <span key={d} className="week-day">{inside}</span>
                ) : (
                  <a key={d} className="week-day" href={dayLink(d)} title={longDate(d)} aria-label={longDate(d)} aria-current={d === date ? 'page' : undefined}>
                    {inside}
                  </a>
                )
              })}
              {weekEnd < today ? (
                <a className="week-step" href={jump(addDays(date, 7))} aria-label="Week after">
                  ›
                </a>
              ) : (
                <span className="week-step" />
              )}
            </nav>
          ) : (
            <div className="date">
              <span>
                {longDate(today)}
                {store.firstName && `. Hello, ${store.firstName}`}
              </span>
              {data.goals.length > 0 && (
                <a className="day-link" href={dayLink(addDays(today, -1))}>
                  <span aria-hidden="true">‹</span> Past days
                </a>
              )}
            </div>
          )}
          <h1>{past ? (date === addDays(today, -1) ? `Yesterday, ${longDate(date)}` : longDate(date)) : headline}</h1>
          <p>{!past ? line : tasks.length || weekly.length ? 'Forgot to check something off? It still counts.' : 'Nothing was planned this day.'}</p>
          {!past && !data.goals.length && (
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
        {!past && (
          <div className="hero-photo">
            <img src={lily} alt="" />
          </div>
        )}
      </section>
      <div className="columns page">
        <section className="wide">
          {(!past || tasks.length > 0) && <h2>{past ? 'What did you do?' : 'Today'}</h2>}
          <ul className="tasks">
            {tasks.map((t) => row(t))}
          </ul>
          {!past && <form className="add" onSubmit={add}>
            <input
              id="extra"
              aria-label="Quick to-do to add to today"
              placeholder="Add a quick to-do"
              maxLength={120}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="button plum">Add</button>
          </form>}
          {weekly.length > 0 && (
            <div className="this-week">
              <h2>{weekStart(date) === weekStart(today) ? 'This week' : 'That week'}</h2>
              <p className="quiet">{weeklyLeft ? 'Any day is fine.' : past ? 'All done.' : 'All done. These start fresh on Monday.'}</p>
              <ul className="tasks">{weekly.map((t) => row(t, t.on))}</ul>
            </div>
          )}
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
