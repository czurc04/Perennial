const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "Mon, Wed, Fri", "Every day" or "Once". */
export const when = (days: number[]) =>
  !days.length ? 'Once' : days.length === 7 ? 'Every day' : [...days].sort().map((d) => DAYS[d].slice(0, 3)).join(', ')

export function DayPicker({ days, onChange, label, note }: { days: number[]; onChange: (days: number[]) => void; label: string; note?: string }) {
  return (
    <div className="days" role="group" aria-label={label}>
      {DAYS.map((day, d) => (
        <button
          key={day}
          type="button"
          aria-label={day}
          aria-pressed={days.includes(d)}
          onClick={() => onChange(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())}
        >
          {day[0]}
        </button>
      ))}
      {note && <span className="quiet">{note}</span>}
    </div>
  )
}
