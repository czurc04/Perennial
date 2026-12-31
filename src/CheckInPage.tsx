import { useState } from 'react'
import { lastSunday, shortDate } from './dates'
import { hasAccounts } from './firebase'
import { petal } from './flowers'
import { IDEAS } from './goals'
import { newId, type Store } from './store'
import { AREAS, type Area } from './types'

const COLORS: Record<Area, string> = { Health: '#d9849a', School: '#7f8a4c', Money: '#e2704f', Mind: '#d8b13c', People: '#9a6aa8', Fun: '#fff6ec' }
const LABELS: [number, number][] = [[200, 36], [342, 104], [342, 288], [200, 356], [58, 288], [58, 104]]
const MIDDLE = Object.fromEntries(AREAS.map((a) => [a, 5])) as Record<Area, number>

export function CheckInPage({ store, today }: { store: Store; today: string }) {
  const { data } = store
  const sunday = lastSunday(today)
  const past = [...data.checkIns].sort((a, b) => b.date.localeCompare(a.date))
  const saved = past.find((c) => c.date === sunday)
  const before = past.find((c) => c.date < sunday)
  const [rates, setRates] = useState(saved?.rates ?? before?.rates ?? MIDDLE)
  const [win, setWin] = useState(saved?.win ?? '')

  const low = AREAS.reduce((a, b) => (rates[b] < rates[a] ? b : a))
  const added = data.extras.some((x) => x.text === IDEAS[low] && !data.days.some((d) => d.done.some((y) => y.task === x.id)))
  const wins = past.filter((c) => c.win && c.date !== sunday).slice(0, 8)

  const save = () =>
    store.update((d) => {
      const id = `week-${sunday}`
      return { ...d, checkIns: [...d.checkIns.filter((c) => c.id !== id), { id, date: sunday, rates, win: win.trim() }] }
    }, 'Check-in saved.')

  const setReminder = (reminder: boolean) =>
    store.update((d) => ({ ...d, reminder }), reminder ? 'Sunday reminder on.' : 'Sunday reminder off.')

  const addIdea = () =>
    store.update(
      (d) => ({ ...d, extras: [...d.extras, { id: newId(), text: IDEAS[low], minutes: 15, added: today }] }),
      'Added to Today.',
    )

  return (
    <main className="split even">
      <section className="side blush">
        <h1>Sunday check-in</h1>
        <p>How did each part of life feel this week? Move a slider and its petal grows.</p>
        <svg className="life" viewBox="0 0 400 380" role="img" aria-label={AREAS.map((a) => `${a} ${rates[a]}`).join(', ')}>
          <circle cx="200" cy="190" r="140" fill="none" stroke="#b98a93" strokeDasharray="3 6" />
          {AREAS.map((a, i) => (
            <path key={a} d={petal(200, 190, i * 60, 14 * rates[a], 10 + 3.4 * rates[a])} fill={COLORS[a]} />
          ))}
          {before &&
            AREAS.map((a, i) => (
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
            <input id={`rate-${a}`} type="range" min="1" max="10" value={rates[a]} onChange={(e) => setRates({ ...rates, [a]: Number(e.target.value) })} />
            <strong>{rates[a]}</strong>
          </div>
        ))}
        <label htmlFor="win">One win from this week</label>
        <input id="win" maxLength={200} placeholder="Ran even though it rained" value={win} onChange={(e) => setWin(e.target.value)} />
        <div className="idea">
          <div>
            <h2>{low} needs some love</h2>
            <p>{IDEAS[low]}</p>
          </div>
          <button className="button lime" disabled={added} onClick={addIdea}>
            {added ? 'On Today' : 'Add to Today'}
          </button>
        </div>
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
