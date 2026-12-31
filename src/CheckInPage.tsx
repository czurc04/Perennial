import { useState } from 'react'
import { lastSunday, shortDate } from './dates'
import { hasAccounts } from './firebase'
import { petal } from './flowers'
import { IDEAS, lastWeek, type Week } from './goals'
import { newId, type Store } from './store'
import { AREAS, type Area } from './types'

const COLORS: Record<Area, string> = { Health: '#d9849a', School: '#7f8a4c', Money: '#e2704f', Mind: '#d8b13c', People: '#9a6aa8', Fun: '#fff6ec' }
const LABELS: [number, number][] = [[200, 36], [342, 104], [342, 288], [200, 356], [58, 288], [58, 104]]
const UNRATED = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>
/** Ratings this low get a suggestion. */
const LOW = 5

const summary = ({ goals, done, of }: Week) =>
  !goals ? 'No goals here yet' : !of ? 'No tasks in the last 7 days' : `${done} of ${of} ${of === 1 ? 'task' : 'tasks'} done in the last 7 days`

export function CheckInPage({ store, today }: { store: Store; today: string }) {
  const { data } = store
  const sunday = lastSunday(today)
  const past = [...data.checkIns].sort((a, b) => b.date.localeCompare(a.date))
  const saved = past.find((c) => c.date === sunday)
  const before = past.find((c) => c.date < sunday)
  const [rates, setRates] = useState(saved?.rates ?? UNRATED)
  const [win, setWin] = useState(saved?.win ?? '')
  const [empty, setEmpty] = useState(false)

  const week = lastWeek(data, today)
  const rated = AREAS.filter((a) => rates[a] > 0)
  // The lowest part, and between equals one that has no goal yet.
  const low = rated
    .filter((a) => rates[a] <= LOW)
    .sort((a, b) => rates[a] - rates[b] || Math.min(week[a].goals, 1) - Math.min(week[b].goals, 1))[0] as Area | undefined
  const added = !!low && data.extras.some((x) => x.text === IDEAS[low] && !data.days.some((d) => d.done.some((y) => y.task === x.id)))
  const wins = past.filter((c) => c.win && c.date !== sunday).slice(0, 8)

  const save = () => {
    if (!rated.length && !win.trim()) return setEmpty(true)
    store.update((d) => {
      const id = `week-${sunday}`
      return { ...d, checkIns: [...d.checkIns.filter((c) => c.id !== id), { id, date: sunday, rates, win: win.trim() }] }
    }, 'Check-in saved.')
  }

  const setReminder = (reminder: boolean) =>
    store.update((d) => ({ ...d, reminder }), reminder ? 'Sunday reminder on.' : 'Sunday reminder off.')

  const addIdea = (area: Area) =>
    store.update(
      (d) => ({ ...d, extras: [...d.extras, { id: newId(), text: IDEAS[area], minutes: 15, added: today }] }),
      'Added to Today.',
    )

  return (
    <main className="split even">
      <section className="side blush">
        <h1>Sunday check-in</h1>
        <p>How did each part of life feel this week? Rate it and its petal grows. Skip any you like.</p>
        <svg className="life" viewBox="0 0 400 380" role="img" aria-label={rated.map((a) => `${a} ${rates[a]}`).join(', ') || 'Nothing rated yet'}>
          <circle cx="200" cy="190" r="140" fill="none" stroke="#b98a93" strokeDasharray="3 6" />
          {AREAS.map((a, i) => rates[a] > 0 && (
            <path key={a} d={petal(200, 190, i * 60, 14 * rates[a], 10 + 3.4 * rates[a])} fill={COLORS[a]} />
          ))}
          {before &&
            AREAS.map((a, i) => before.rates[a] > 0 && (
              <path key={a} d={petal(200, 190, i * 60, 14 * before.rates[a], 10 + 3.4 * before.rates[a])} fill="none" stroke="#5c1238" strokeDasharray="4 4" />
            ))}
          <circle cx="200" cy="190" r="9" fill="#5c1238" />
          {AREAS.map((a, i) => (
            <text key={a} x={LABELS[i][0]} y={LABELS[i][1]} textAnchor="middle">
              {a}
            </text>
          ))}
        </svg>
        {before && <p>The dashed petals are from {shortDate(before.date)}.</p>}
      </section>
      <section className="main form">
        <p className="quiet">Week of {shortDate(sunday)}</p>
        {AREAS.map((a) => (
          <div key={a} className="slider">
            <label htmlFor={`rate-${a}`}>{a}</label>
            <input
              id={`rate-${a}`}
              type="range"
              min="0"
              max="10"
              value={rates[a]}
              aria-valuetext={rates[a] ? String(rates[a]) : 'Not rated'}
              aria-describedby={`did-${a}`}
              onChange={(e) => {
                setEmpty(false)
                setRates({ ...rates, [a]: Number(e.target.value) })
              }}
            />
            <strong>{rates[a] || '–'}</strong>
            <p id={`did-${a}`} className="quiet">
              {summary(week[a])}
            </p>
          </div>
        ))}
        <label htmlFor="win">One win from this week</label>
        <input id="win" maxLength={200} placeholder="Ran even though it rained" value={win} onChange={(e) => { setEmpty(false); setWin(e.target.value) }} />
        {low && (
          <div className="idea">
            <div>
              <h2>{low} needs some love</h2>
              <p>{IDEAS[low]}</p>
              {!week[low].goals && (
                <p>
                  You don't have a goal here yet. <a href="#/plant">Plant one</a>
                </p>
              )}
            </div>
            <button className="button lime" disabled={added} onClick={() => addIdea(low)}>
              {added ? 'On Today' : 'Add to Today'}
            </button>
          </div>
        )}
        {empty && (
          <p className="problem" role="alert">
            Rate at least one part of life or write down a win first.
          </p>
        )}
        <button className="button plum full" onClick={save}>
          {saved ? 'Update check-in' : 'Save check-in'}
        </button>
        {hasAccounts && (
          <label className="remind">
            <input type="checkbox" checked={data.reminder ?? false} onChange={(e) => setReminder(e.target.checked)} />
            <span>
              Email me a Sunday reminder
              <small>Only if you haven't checked in yet. It goes to the Google email you sign in with.</small>
            </span>
          </label>
        )}
        {wins.length > 0 && (
          <>
            <h2>Your wins</h2>
            <ul className="lines">
              {wins.map((c) => (
                <li key={c.id}>
                  <span>{c.win}</span>
                  <span>{shortDate(c.date)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  )
}
