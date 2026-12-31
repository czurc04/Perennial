import { beforeEach, describe, expect, test, vi } from 'vitest'
import { Account, type Backend } from './account'
import { EMPTY, diff, type Changes, type Item } from './data'
import { LOCAL_KEY, loadLocal, localBackend } from './local'
import type { Data, Goal } from './types'

const goal = (id: string, name = id): Goal => ({
  id, name, area: 'Fun', why: '', minutes: 15, start: '2027-01-01', due: '2027-12-31', tasks: [], milestones: [],
})
const data = (goals: Goal[]): Data => ({ ...EMPTY, goals })
const names = (a: Account) => a.data.goals.map((g) => g.name).sort()

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

/** A stand-in for Firestore: one shared copy, pushed to every listening device. */
class Cloud {
  items = new Map<string, Item>()
  listeners = new Set<() => void>()
  commits = 0

  device() {
    const state = { online: true, reject: false, waiting: [] as (() => void)[] }
    const backend: Backend = {
      listen: (onItems) => {
        const push = () => state.online && onItems(structuredClone([...this.items.values()]))
        this.listeners.add(push)
        push()
        return () => void this.listeners.delete(push)
      },
      commit: (changes: Changes) =>
        new Promise((resolve, reject) => {
          if (state.reject) return reject(new Error('denied'))
          const send = () => {
            this.commits++
            for (const [id, item] of changes) {
              if (item) this.items.set(id, structuredClone(item))
              else this.items.delete(id)
            }
            this.listeners.forEach((push) => push())
            resolve()
          }
          if (state.online) send()
          else state.waiting.push(send)
        }),
    }
    return { backend, state }
  }
}

const noop = () => {}
const settle = () => vi.advanceTimersByTimeAsync(1000)
let cloud: Cloud

beforeEach(() => {
  vi.useFakeTimers()
  cloud = new Cloud()
})

function device(storage = memoryStorage(), guest: Data = EMPTY, onAdded = noop) {
  const { backend, state } = cloud.device()
  const account = new Account('me', storage, noop)
  const edit = (fn: (d: Data) => Data) => account.change(diff(account.data, fn(account.data)))
  const connect = () => account.connect(backend, guest, onAdded)
  return { account, state, storage, edit, connect }
}

const addGoal = (g: Goal) => (d: Data) => ({ ...d, goals: [...d.goals, g] })
const rename = (id: string, name: string) => (d: Data) => ({
  ...d,
  goals: d.goals.map((g) => (g.id === id ? { ...g, name } : g)),
})
const remove = (id: string) => (d: Data) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) })

describe('syncing', () => {
  test('edits and deletes on the computer reach the phone', async () => {
    const computer = device()
    const phone = device()
    computer.connect()
    phone.connect()
    computer.edit(addGoal(goal('a')))
    computer.edit(addGoal(goal('b')))
    await settle()
    expect(names(phone.account)).toEqual(['a', 'b'])
    phone.edit(remove('a'))
    await settle()
    expect(names(computer.account)).toEqual(['b'])
    expect(computer.account.status).toBe('synced')
  })

  test('typing is sent once typing pauses, not on every key', async () => {
    const computer = device()
    computer.connect()
    computer.edit(addGoal(goal('a', '')))
    for (const t of ['L', 'Le', 'Leg', 'Legs']) computer.edit(rename('a', t))
    await settle()
    expect(cloud.commits).toBe(1)
    expect(names(computer.account)).toEqual(['Legs'])
  })

  test('an update from the phone does not undo what is being typed here', async () => {
    const computer = device()
    const phone = device()
    computer.connect()
    phone.connect()
    computer.edit(addGoal(goal('a')))
    await settle()
    computer.edit(rename('a', 'typing'))
    phone.edit(addGoal(goal('b')))
    phone.account.flush()
    await vi.advanceTimersByTimeAsync(10)
    expect(names(computer.account)).toEqual(['b', 'typing'])
  })

  test('an edit made while the last one is still sending is kept', async () => {
    const computer = device()
    computer.connect()
    computer.edit(addGoal(goal('a', 'one')))
    computer.state.online = false
    await settle()
    computer.edit(rename('a', 'two'))
    computer.state.online = true
    computer.state.waiting.splice(0).forEach((send) => send())
    await vi.advanceTimersByTimeAsync(10)
    expect(names(computer.account)).toEqual(['two'])
    await settle()
    expect((cloud.items.get('a') as { value: Goal }).value.name).toBe('two')
  })

  test('offline edits survive closing the app and sync later', async () => {
    const storage = memoryStorage()
    const first = device(storage)
    first.connect()
    first.state.online = false
    first.edit(addGoal(goal('a')))
    await settle()
    first.account.disconnect()

    const reopened = device(storage)
    expect(names(reopened.account)).toEqual(['a'])
    expect(reopened.account.loaded).toBe(true)
    reopened.connect()
    await settle()
    expect(cloud.items.has('a')).toBe(true)
    expect(reopened.account.hasUnsaved).toBe(false)
  })

  test('a refused save keeps the change on the device', async () => {
    const computer = device()
    computer.connect()
    computer.state.reject = true
    computer.edit(addGoal(goal('a')))
    await settle()
    expect(computer.account.status).toBe('error')
    expect(names(computer.account)).toEqual(['a'])
    computer.state.reject = false
    computer.edit(addGoal(goal('b')))
    await settle()
    expect(cloud.items.size).toBe(2)
    expect(computer.account.status).toBe('synced')
  })
})

test('the Sunday reminder can be turned on and off from any device', async () => {
  const computer = device()
  const phone = device()
  computer.connect()
  phone.connect()
  computer.edit((d) => ({ ...d, reminder: true }))
  await settle()
  expect(phone.account.data.reminder).toBe(true)
  expect(cloud.items.get('reminder')).toEqual({ kind: 'reminder', value: { id: 'reminder' } })
  phone.edit((d) => ({ ...d, reminder: false }))
  await settle()
  expect(computer.account.data.reminder).toBeFalsy()
  expect(cloud.items.has('reminder')).toBe(false)
})

describe('signing in for the first time', () => {
  test('goals already on the device are added, without replacing newer online ones', async () => {
    cloud.items.set('a', { kind: 'goal', value: goal('a', 'newer online') })
    const added = vi.fn()
    const computer = device(memoryStorage(), data([goal('a', 'old'), goal('b')]), added)
    computer.connect()
    await settle()
    expect(added).toHaveBeenCalledOnce()
    expect(names(computer.account)).toEqual(['b', 'newer online'])
    expect([...cloud.items.keys()].sort()).toEqual(['a', 'b'])
  })

  test('nothing is handed over until the account has answered', () => {
    const added = vi.fn()
    const computer = device(memoryStorage(), data([goal('c')]), added)
    computer.state.online = false
    computer.connect()
    expect(added).not.toHaveBeenCalled()
    expect(computer.account.loaded).toBe(false)
  })
})

test('without accounts, goals are kept on the device and join the account later', async () => {
  const storage = memoryStorage()
  const local = new Account('this-device', storage, noop)
  local.connect(localBackend(storage), EMPTY, noop)
  expect(local.loaded).toBe(true)
  local.change(diff(local.data, data([goal('a')])))
  await settle()
  expect(local.status).toBe('synced')
  expect(loadLocal(storage).goals.map((g) => g.id)).toEqual(['a'])

  const signedIn = device(storage, loadLocal(storage), () => storage.removeItem(LOCAL_KEY))
  signedIn.connect()
  await settle()
  expect(cloud.items.has('a')).toBe(true)
  expect(loadLocal(storage)).toEqual(EMPTY)
})
