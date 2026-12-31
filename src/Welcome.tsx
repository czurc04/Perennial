import { useState } from 'react'
import lily from './assets/lily-hero.webp'
import { signIn } from './firebase'

export function Welcome() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    setMessage(await signIn())
    setBusy(false)
  }

  return (
    <main className="hero welcome">
      <div className="hero-text">
        <h1>Perennial</h1>
        <p>Plant a goal, do one small thing at a time, and watch it bloom.</p>
        <button className="button pink" disabled={busy} onClick={start}>
          Continue with Google
        </button>
        {message && <p role="alert">{message}</p>}
      </div>
      <div className="hero-photo">
        <img src={lily} alt="" />
      </div>
    </main>
  )
}
