import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Account } from './account'
import { EMPTY, apply, diff, type Changes } from './data'
import { toDateString } from './dates'
import { backendFor, hasAccounts, signOut as endSession, watchUser } from './firebase'
import { LOCAL_KEY, loadLocal, localBackend } from './local'
import type { Data } from './types'

/** Who was signed in last, so their goals show at once, even offline. */
const USER_KEY = 'perennial-user'
const DEVICE = 'this-device'

export const newId = () => crypto.randomUUID()

/** A short message, with an Undo when there are changes to reverse. */
type Notice = { message: string; undo?: Changes }

/** Today's date, kept right when the app is left open past midnight. */
export function useToday() {
  const [today, setToday] = useState(() => toDateString(new Date()))
  useEffect(() => {
    const check = () => setToday(toDateString(new Date()))
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

export function useStore() {
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [account, setAccount] = useState<Account | null>(() => {
    const uid = hasAccounts ? localStorage.getItem(USER_KEY) : DEVICE
    return uid ? new Account(uid, localStorage, redraw) : null
  })
  /** False until we know whether someone is signed in. */
  const [ready, setReady] = useState(account !== null)
  const [firstName, setFirstName] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const accountRef = useRef(account)

  useEffect(() => {
    if (!hasAccounts) {
      const device = accountRef.current
      device?.connect(localBackend(localStorage), EMPTY, () => {})
      return () => device?.disconnect()
    }
    const show = (next: Account | null) => {
      if (accountRef.current !== next) {
        accountRef.current?.disconnect()
        setNotice(null)
      }
      accountRef.current = next
      setAccount(next)
      setReady(true)
    }
    const stopWatching = watchUser((person) => {
      setFirstName(person?.displayName?.split(' ')[0] ?? '')
      if (!person) {
        localStorage.removeItem(USER_KEY)
        show(null)
        return
      }
      localStorage.setItem(USER_KEY, person.uid)
      const current = accountRef.current
      const next = current?.uid === person.uid ? current : new Account(person.uid, localStorage, redraw)
      show(next)
      const guest = loadLocal(localStorage)
      next.connect(backendFor(person.uid), guest, () => {
        // They belong to the account now.
        localStorage.removeItem(LOCAL_KEY)
      })
    })
    return () => {
      stopWatching()
      accountRef.current?.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.undo ? 12_000 : 6_000)
    return () => clearTimeout(timer)
  }, [notice])

  // Send the last edits before the page goes away.
  useEffect(() => {
    const flush = () => accountRef.current?.flush()
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const data = account ? account.data : EMPTY

  /** Makes a change. A message is shown if given, with an Undo if asked for. */
  const update = useCallback(
    (fn: (d: Data) => Data, message = '', canUndo = false) => {
      if (!account) return
      const before = account.data
      const after = fn(before)
      setNotice(message ? { message, undo: canUndo ? diff(after, before) : undefined } : null)
      account.change(diff(before, after))
    },
    [account],
  )

  function undo() {
    if (account && notice?.undo) account.change(diff(account.data, apply(account.data, notice.undo)))
    setNotice(null)
  }

  /** Returns a message if signing out now would lose changes, otherwise ''. */
  async function signOut(): Promise<string> {
    if (account?.hasUnsaved) {
      account.flush()
      return "Some changes haven't synced yet. Connect to the internet, wait a moment, then sign out."
    }
    account?.forget()
    await endSession()
    return ''
  }

  return {
    data,
    update,
    notice,
    undo,
    dismiss: () => setNotice(null),
    ready,
    signedIn: account !== null,
    loaded: account?.loaded ?? false,
    status: account?.status ?? 'connecting',
    saveFailed: account?.storageFailed ?? false,
    firstName,
    signOut,
  }
}

export type Store = ReturnType<typeof useStore>
