import type { Backend } from './account'
import { EMPTY, apply, fromItems, isData, toItems } from './data'
import type { Data } from './types'

/** Goals kept on this device while the app has no accounts. They move into the account at first sign-in. */
export const LOCAL_KEY = 'perennial-local'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

export function loadLocal(storage: Storage): Data {
  try {
    const saved: unknown = JSON.parse(storage.getItem(LOCAL_KEY) ?? 'null')
    // Rebuilding puts goals back in planting order.
    return isData(saved) ? fromItems(toItems(saved).values()) : EMPTY
  } catch {
    return EMPTY
  }
}

/** Stands in for the online copy, so the rest of the app works the same without accounts. */
export function localBackend(storage: Storage): Backend {
  let push = () => {}
  return {
    listen(onItems) {
      push = () => onItems([...toItems(loadLocal(storage)).values()])
      push()
      return () => {
        push = () => {}
      }
    },
    async commit(changes) {
      storage.setItem(LOCAL_KEY, JSON.stringify(apply(loadLocal(storage), changes)))
      push()
    },
  }
}
