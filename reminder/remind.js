/** The Sunday on or before a moment, in UTC, written YYYY-MM-DD. */
export function lastSunday(now) {
  const day = new Date(now)
  day.setUTCDate(day.getUTCDate() - day.getUTCDay())
  return day.toISOString().slice(0, 10)
}

/**
 * The email addresses of everyone who asked for a reminder and hasn't checked in
 * this week. `exists(uid, ids)` says which of a person's saved items exist.
 */
export async function whoToRemind(users, exists, sunday) {
  const emails = []
  for (const user of users) {
    if (!user.email || !user.emailVerified || user.disabled) continue
    const [wantsEmail, checkedIn] = await exists(user.uid, ['reminder', `week-${sunday}`])
    if (wantsEmail && !checkedIn) emails.push(user.email)
  }
  return emails
}

const CHECK_IN = 'https://czurc04.github.io/Perennial/#/check-in'

export const message = (from, to) => ({
  from: { name: 'Perennial', address: from },
  to,
  subject: 'Time for your Sunday check-in 🌷',
  text: `Hi!

It's Sunday, so it's time to check in. Rate how each part of your life felt this week and write down one win. It only takes a couple of minutes.

${CHECK_IN}

You're getting this because you turned on Sunday reminders in Perennial. To stop them, open the link above and uncheck "Email me a Sunday reminder".`,
  html: `<div style="background:#fdf4ee;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#26301a">
<div style="max-width:460px;margin:0 auto">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;margin:0 0 16px">Time for your Sunday check-in 🌷</h1>
<p style="margin:0 0 24px">Rate how each part of your life felt this week and write down one win. It only takes a couple of minutes.</p>
<p style="margin:0 0 32px"><a href="${CHECK_IN}" style="display:inline-block;background:#5c1238;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px">Check in</a></p>
<p style="margin:0;font-size:14px;color:#56603f">You're getting this because you turned on Sunday reminders in Perennial. To stop them, open your check-in page and uncheck "Email me a Sunday reminder".</p>
</div></div>`,
})
