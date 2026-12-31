# Perennial

A goal tracker where every goal is a flower. Finish small tasks and it grows from a seedling to a bud to full bloom.

- **Today** shows the small tasks for the day.
- **Garden** shows every goal as a flower, and the whole year as dots.
- **Goals** holds the details, tasks and milestones for each goal.
- **Check-in** is a weekly look at six parts of life, and one win worth remembering.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests.

## Set up accounts

Until this is done, goals are saved only in the browser they were made in. They move into your account the first time you sign in on that browser.

1. In the [Firebase console](https://console.firebase.google.com), create a project called Perennial.
2. Under **Authentication**, turn on **Google** sign-in. In its settings, add `czurc04.github.io` to the authorized domains.
3. Under **Firestore Database**, create a database in production mode. Paste in the contents of `firestore.rules` on the **Rules** tab and publish them. These keep each person's goals private.
4. In **Project settings**, add a web app and copy its config into `src/firebase.ts`, in place of `null`.

## Publish

Pushing to `main` publishes the site with GitHub Pages. In the repository's **Settings**, under **Pages**, set the source to **GitHub Actions** first.

## Photos

Lily photos by [Natalie Kinnear](https://unsplash.com/photos/01o_HP0wu_E) and [Darius Cotoi](https://unsplash.com/photos/CIFXXg_kjw8) on Unsplash.
