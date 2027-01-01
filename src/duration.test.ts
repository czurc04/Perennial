import { expect, test } from 'vitest'
import { durationText, readDuration } from './duration'

test('a length of time can be typed the way people say it', () => {
  for (const [text, minutes] of [['90', 90], ['2 hours', 120], ['1.5 h', 90], ['1 hr 30 min', 90], ['1h30', 90], ['1 hour and 15 minutes', 75], ['1:30', 90], ['75 mins', 75]] as const)
    expect([text, readDuration(text)]).toEqual([text, minutes])
  for (const text of ['', 'a while', '0', '25 hours', '-5', '1:75']) expect([text, readDuration(text)]).toEqual([text, NaN])
})

test('what is shown can be read back', () => {
  expect([5, 60, 90, 120].map(durationText)).toEqual(['5 min', '1 hr', '1 hr 30 min', '2 hr'])
  for (let m = 1; m <= 1440; m++) expect(readDuration(durationText(m))).toBe(m)
})
