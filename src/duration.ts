/** Lengths of time people can pick without typing. */
export const QUICK_TIMES = [5, 15, 30, 60]

/** "45 min", "2 hr" or "1 hr 30 min". */
export function durationText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(' ') || '0 min'
}

/** Reads "90", "2 hours", "1.5 h", "1 hr 30 min" or "1:30" as minutes. NaN when it isn't a length of time up to a day. */
export function readDuration(text: string): number {
  const t = text.trim().toLowerCase()
  const clock = t.match(/^(\d{1,2}):([0-5]\d)$/)
  const words = t.match(/^(?:(\d*\.?\d+)\s*(?:h|hr|hrs|hour|hours)\.?)?\s*(?:and\s+)?(?:(\d+)\s*(?:m|min|mins|minute|minutes)?\.?)?$/)
  let minutes = NaN
  if (clock) minutes = Number(clock[1]) * 60 + Number(clock[2])
  else if (words && (words[1] || words[2])) minutes = Math.round(Number(words[1] ?? 0) * 60 + Number(words[2] ?? 0))
  return minutes >= 1 && minutes <= 1440 ? minutes : NaN
}
