import { useState } from 'react'
import { shortDate } from './dates'
import { Flower } from './flowers'
import { BLOOM, firstDay, progress, shortStatus, stage, yearDots, type Dot } from './goals'
import type { Data } from './types'

const KEY: [Dot, string][] = [
  ['all', 'Everything done'],
  ['some', 'Some done'],
  ['rest', 'Rest day'],
]

export function Garden({ data, today }: { data: Data; today: string }) {
  const thisYear = Number(today.slice(0, 4))
  const years = [...new Set([thisYear, ...data.days.map((d) => Number(d.date.slice(0, 4)))])].sort()
  const [year, setYear] = useState(thisYear)
  const months = yearDots(data, year, today)
  const all = months.flatMap((m) => m.dots)
  const dayNumber = all.findIndex((d) => d.date === today) + 1
  const first = firstDay(data, today)
  const inBloom = data.goals.filter((g) => progress(g, data.days) >= BLOOM).length

  return (
    <main>
      <section className="scene">
        <svg viewBox="0 0 1200 500" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 230C150 130 280 160 420 250C560 160 760 130 900 220C1010 160 1110 170 1200 200V500H0Z" fill="#c3c795" />
          <path d="M0 300C200 220 380 330 600 300C820 250 1000 330 1200 270V500H0Z" fill="#f7ead9" opacity=".75" />
          <path d="M0 330C180 260 330 350 560 350C800 350 960 270 1200 330V500H0Z" fill="#a3aa66" />
        </svg>
        <div className="scene-title">
          <h1>Your garden</h1>
          <p>
            {data.goals.length
              ? `${inBloom} of ${data.goals.length} in bloom. Pick a flower to see its goal.`
              : 'Nothing planted yet. Your first goal will grow here.'}
          </p>
        </div>
        <div className="bed">
          {data.goals.map((g) => {
            const p = progress(g, data.days)
            return (
              <a key={g.id} href={`#/goals/${g.id}`}>
                <Flower area={g.area} p={p} />
                <strong>{g.name}</strong>
                <span>
                  {stage(p)}, {shortStatus(g, data.days)}
                </span>
              </a>
            )
          })}
          {!data.goals.length && (
            <a href="#/plant">
              <Flower area="Health" p={0.1} />
              <strong>Plant a goal</strong>
            </a>
          )}
        </div>
      </section>
      <section className="page">
        <div className="year-head">
          <h2>{year === thisYear ? `Day ${dayNumber} of ${all.length}` : year}</h2>
          {years.length > 1 && (
            <select id="year" aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          )}
          <div className="key">
            {KEY.map(([kind, name]) => (
              <span key={kind}>
                <i className={`dot ${kind}`} />
                {name}
              </span>
            ))}
          </div>
        </div>
        {data.goals.length > 0 && <p className="dots-hint">Forgot to check something off? Pick a day to open it.</p>}
        <div className="months">
          {months.map((m) => (
            <div key={m.name}>
              <h3>{m.name}</h3>
              <div className="dots" role="img" aria-label={`${m.name}: ${m.dots.filter((d) => d.kind === 'all').length} days with everything done, ${m.dots.filter((d) => d.kind === 'some').length} with some done`}>
                {m.dots.map((d) => {
                  const look = { title: shortDate(d.date), className: `dot ${d.kind}${d.date === today ? ' now' : ''}` }
                  // The arrows on Today reach the same days by keyboard, without a stop at every dot.
                  return data.goals.length > 0 && d.date >= first && d.date <= today ? (
                    <a key={d.date} {...look} tabIndex={-1} href={d.date === today ? '#/' : `#/day/${d.date}`} />
                  ) : (
                    <i key={d.date} {...look} />
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
