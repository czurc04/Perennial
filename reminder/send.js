import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import nodemailer from 'nodemailer'
import { lastSunday, message, whoToRemind } from './remind.js'

// This repository is public, and so are these logs. Only ever print counts and
// error codes here, never an email address, a user id or a whole error.
const stop = (text) => {
  console.error(text)
  process.exit(1)
}
const code = (error) => error?.code ?? error?.name ?? 'unknown error'

const { FIREBASE_KEY, GMAIL_ADDRESS, GMAIL_APP_PASSWORD, TEST_ONLY } = process.env
for (const [name, value] of Object.entries({ FIREBASE_KEY, GMAIL_ADDRESS, GMAIL_APP_PASSWORD }))
  if (!value) stop(`The ${name} secret is missing.`)

let key
try {
  key = cert(JSON.parse(FIREBASE_KEY))
} catch {
  stop('FIREBASE_KEY is not a complete key file. Paste in everything from the first { to the last }.')
}

let emails
try {
  const app = initializeApp({ credential: key })
  const db = getFirestore(app)
  const users = []
  let page
  do {
    const result = await getAuth(app).listUsers(1000, page)
    users.push(...result.users)
    page = result.pageToken
  } while (page)
  const exists = async (uid, ids) =>
    (await db.getAll(...ids.map((id) => db.doc(`users/${uid}/items/${id}`)))).map((d) => d.exists)
  emails = await whoToRemind(users, exists, lastSunday(Date.now()))
} catch (error) {
  stop(`Couldn't read from Firebase (${code(error)}).`)
}
console.log(`${emails.length} to remind.`)

// A test reads everything for real, but only writes to the sending address.
if (TEST_ONLY === 'true') emails = [GMAIL_ADDRESS]

const gmail = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: GMAIL_ADDRESS, pass: GMAIL_APP_PASSWORD.replaceAll(' ', '') },
})
let failed = 0
for (const email of emails) {
  try {
    await gmail.sendMail(message(GMAIL_ADDRESS, email))
  } catch (error) {
    failed++
    console.error(`One email didn't send (${code(error)}).`)
  }
}
console.log(`${emails.length - failed} sent${TEST_ONLY === 'true' ? ' as a test, to the sending address only' : ''}.`)
if (failed) process.exit(1)
