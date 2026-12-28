# Body Map

Turns your [Hevy](https://www.hevyapp.com) history into a 3D body you can turn. Every muscle is coloured by how many sets a week you give it, so the ones you skip are easy to spot.

Independent project, not made or endorsed by Hevy. Not medical advice.

- **Tap a muscle** for its sets per week, the change from the period before, the trend since your first workout and the exercises behind it.
- **Choose a period:** 4 weeks, 3 months, 12 months or all time.
- **Play history** to watch your training change month by month.

It only reads. There is no code that changes anything in Hevy.

## Run it on your own account

Needs Node 23.6 or newer and a Hevy API key. No packages to install.

```bash
cp .env.example .env   # then paste your key after HEVY_API_KEY=
npm start              # http://localhost:4190
```

`http://localhost:4190/example` shows made-up training. `npm test` runs everything against made-up data.

## Let other people sign in

Create an app at [developers.hevy.com/apps](https://developers.hevy.com/apps) with the scopes `read-workout` and `read-exercise` and the redirect URI `http://localhost:4190/callback/hevy`. Put its ID and secret in `.env` as `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET`, restart, and open `http://localhost:4190`.

Each person sees only their own account. **Disconnect** deletes their sign-in and history from that browser.

## How it counts

- A working set gives 1 to the muscle the exercise targets and ½ to each muscle Hevy lists as helping. Warm-ups are left out.
- Cardio and full-body exercises have no single muscle, so they count in the totals but not on the body.
- The colour scale is the same for every period and every person: six steps of 3 sets, from 0 to 15 and over.
- A period shorter than a week counts as a week.
- It measures how much you train a muscle, not how strong or big it is. The figure is a general shape, not your measurements.

## Data

There is no database.

| Where | What |
|---|---|
| Server | Your sign-in, in memory while you use it. Workouts pass through and are not saved |
| Your browser | The sign-in, encrypted in a cookie, and a reduced history: dates, exercises and set counts |

Weights, notes and workout names are dropped on the server and never reach the page.

Hevy allows 1,000 requests per 5 minutes for the whole server, and a first visit needs one for every 10 workouts. Later visits ask only for what changed. If the limit is reached, the page waits and carries on by itself.

## The figure

`scripts/body.mjs` describes the body as simple shapes and `npm run sculpt` turns them into `public/body.json`. No 3D model or library was used.

## Putting it online

`render.yaml` runs it on [Render](https://render.com)'s free plan. Fill in `HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET` and `CONTACT` (shown on the privacy page), then add `https://<your address>/callback/hevy` to the app's redirect URIs. The server refuses to start in public unless sign-in, `CONTACT` and `HOSTING` are set, so it can never run open with your own API key.
