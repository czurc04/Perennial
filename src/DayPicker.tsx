import type { Plan } from './types'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "Mon, Wed, Fri", "Every day", "Any time in the week" or "Once". */
export const when = ({ days, weekly }: Plan) =>
  weekly ? 'Any time in the week' : !days.length ? 'Once' : days.length === 7 ? 'Every day' : [...days].sort().map((d) => DAYS[d].slice(0, 3)).join(', ')

/** Picks certain days, or any time in the week. Never both. */
export function DayPicker({ plan, onChange, label, note }: { plan: Plan; onChange: (plan: Plan) => void; label: string; note?: string }) {
  const { days, weekly } = plan
  return (
    <div className="days" role="group" aria-label={label}>
      {DAYS.map((day, d) => (
        <button
          key={day}
          type="button"
          aria-label={day}
          aria-pressed={days.includes(d)}
          onClick={() => onChange({ days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort() })}
        >
          {day[0]}
        </button>
      ))}
      <button type="button" className="any-time" aria-pressed={!!weekly} onClick={() => onChange(weekly ? { days: [] } : { days: [], weekly: true })}>
        Any time in the week
      </button>
      {note && <span className="quiet">{note}</span>}
    </div>
  )
}
