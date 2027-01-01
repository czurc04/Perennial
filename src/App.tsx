import { Fragment, useEffect, useState } from 'react'
import { CheckInPage } from './CheckInPage'
import { hasAccounts } from './firebase'
import { Garden } from './Garden'
import { GoalForm } from './GoalForm'
import { Goals } from './GoalsPage'
import { CREDITS } from './photos'
import { Plant } from './Plant'
import { useStore, useToday } from './store'
import { Today } from './Today'
import { Welcome } from './Welcome'

const TABS = [
  ['', 'Today'],
  ['garden', 'Garden'],
  ['goals', 'Goals'],
  ['check-in', 'Check-in'],
]

function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const [, page = '', id = ''] = hash.split('/')
  useEffect(() => {
    // Choosing a goal scrolls to its details instead.
    if (!(page === 'goals' && id)) window.scrollTo(0, 0)
  }, [page, id])
  return { page, id }
}

export function App() {
  const store = useStore()
  const today = useToday()
  const { page, id } = useRoute()
  const [signOutMessage, setSignOutMessage] = useState('')
  const { data, notice } = store

  if (!store.ready) return null
  if (!store.signedIn) return <Welcome />

  const editing = page === 'edit' ? data.goals.find((g) => g.id === id) : undefined

  function screen() {
    if (!store.loaded)
      return (
        <p className="empty">
          {store.status === 'error'
            ? "Couldn't load your garden. Check your internet connection, then reload the page."
            : 'Loading your garden.'}
        </p>
      )
    if (page === 'garden') return <Garden data={data} today={today} />
    if (page === 'goals') return <Goals store={store} today={today} id={id} />
    if (page === 'check-in') return <CheckInPage store={store} today={today} />
    if (page === 'plant') return <Plant store={store} today={today} id={id} />
    if (editing) return <GoalForm key={editing.id} store={store} goal={editing} />
    // A day that hasn't come yet, or isn't a day, is just today.
    const date = page === 'day' && /^\d{4}-\d\d-\d\d$/.test(id) && id < today ? id : today
    return <Today key={date} store={store} today={today} date={date} />
  }

  const current = page === 'edit' ? 'goals' : page === 'day' ? '' : page
  return (
    <>
      <header className="top">
        <a className="brand" href="#/">
          Perennial
        </a>
        <nav aria-label="Main">
          {TABS.map(([path, name]) => (
            <a key={path} href={`#/${path}`} aria-current={current === path ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        <a className="button pink" href="#/plant">
          Plant a goal
        </a>
      </header>
      {store.saveFailed && (
        <p className="warning" role="alert">
          Your latest changes aren't being saved in this browser. Free up some space or leave private browsing, then try
          again.
        </p>
      )}
      {store.loaded && store.status === 'error' && (
        <p className="warning" role="alert">
          Your latest changes haven't synced yet. They're kept on this device and will be sent with your next change.
        </p>
      )}
      {screen()}
      <footer className="foot">
        <span>
          {hasAccounts ? (store.status === 'synced' ? 'Synced to your account' : 'Saving') : 'Saved on this device only'}
        </span>
        <span>
          Photos from Unsplash by{' '}
          {CREDITS.map(([name, link], i) => (
            <Fragment key={link}>
              {i > 0 && (i === CREDITS.length - 1 ? ' and ' : ', ')}
              <a href={link}>{name}</a>
            </Fragment>
          ))}
        </span>
        {hasAccounts && (
          <button className="link" onClick={async () => setSignOutMessage(await store.signOut())}>
            Sign out
          </button>
        )}
        {signOutMessage && <span role="alert">{signOutMessage}</span>}
      </footer>
      <div className="toast-area" role="status">
        {notice && (
          <div className="toast">
            <span>{notice.message}</span>
            {notice.undo && <button onClick={store.undo}>Undo</button>}
            <button onClick={store.dismiss}>Close</button>
          </div>
        )}
      </div>
    </>
  )
}
