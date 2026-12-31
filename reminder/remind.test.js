import { expect, test } from 'vitest'
import { lastSunday, message, whoToRemind } from './remind.js'

test('a late job still belongs to the same Sunday', () => {
  expect(lastSunday(Date.parse('2027-01-03T22:07:00Z'))).toBe('2027-01-03')
  expect(lastSunday(Date.parse('2027-01-04T01:30:00Z'))).toBe('2027-01-03')
  expect(lastSunday(Date.parse('2027-01-02T23:59:00Z'))).toBe('2026-12-27')
})

test('only people who asked and have not checked in this week are emailed', async () => {
  const saved = {
    asked: ['reminder'],
    checkedIn: ['reminder', 'week-2027-01-03'],
    lastWeek: ['reminder', 'week-2026-12-27'],
    neverAsked: [],
    unverified: ['reminder'],
    disabled: ['reminder'],
  }
  const users = Object.keys(saved).map((uid) => ({
    uid,
    email: `${uid}@example.com`,
    emailVerified: uid !== 'unverified',
    disabled: uid === 'disabled',
  }))
  const exists = async (uid, ids) => ids.map((id) => saved[uid].includes(id))
  expect(await whoToRemind(users, exists, '2027-01-03')).toEqual(['asked@example.com', 'lastWeek@example.com'])
})

test('each email goes to one person and links to the check-in', () => {
  const email = message('garden@example.com', 'friend@example.com')
  expect(email.to).toBe('friend@example.com')
  for (const body of [email.text, email.html]) {
    expect(body).toContain('https://czurc04.github.io/Perennial/#/check-in')
    expect(body).toContain('Email me a Sunday reminder')
  }
})
