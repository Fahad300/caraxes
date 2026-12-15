# Caraxes

A personal gym and diet tracker with a dragon that grows as you train. Installs to the iPhone home screen, works offline, and syncs between devices through a private GitHub repo. No accounts, no servers, no database to run.

## Use it

1. Open the app URL in Safari on the iPhone: `https://<your-username>.github.io/caraxes/`
2. Tap **Share → Add to Home Screen**. It now opens full screen and works offline.
3. To sync between devices, go to **Settings → Sync across devices** on each device and connect the same private data repo (see below).

### Sync setup (once per device)

1. Create an empty **private** repo, e.g. `caraxes-data`.
2. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new): *Repository access → Only select repositories → caraxes-data*, *Permissions → Contents: Read and write*. Nothing else.
3. In Caraxes → Settings, enter your username, the repo name and the token.

The token stays in the device's local storage and is only sent to `api.github.com`. Your log is stored in the data repo as `events/YYYY-MM.json`, one entry per line, so the repo history doubles as a training diary and a backup. **Settings → Backup** exports and imports the whole log as one file.

## How it works

```
src/
  core/                 the platform: knows nothing about gyms or food
    events.ts           EventMap: every event type, extended by modules
    log.ts              record(), remove(), setSetting(): the only way to write
    db.ts               on-device storage (IndexedDB via Dexie)
    useLog.tsx          live, read-only view of the log for screens
    module.ts           AppModule and RewardSource contracts
    sync/               engine (merge by id, retry on conflict) + GitHub adapter
  modules/
    day/                Start my day: morning check-in (sleep, energy, weight)
    training/           5-day plan, Start gym clock, custom exercises, set logging, rest timer, overload advice, PRs
    diet/               meals, kcal/protein targets, favourites
    activity/           sport and activities (padel, badminton, swimming…) with a timer
    body/               weigh-ins and trend
    rewards/            XP, levels, dragon stages, streaks, achievements (the Lair)
    registry.ts         the list of enabled modules
  pages/                Today and Settings
  ui/                   shared components and theme
```

**The activity log is the source of truth.** Every action is an immutable event (`training.set`, `diet.meal`, `body.weight`, …). Deleting adds a `core.deleted` tombstone; settings are `core.setting` events where the newest wins. Everything on screen, including XP, is derived from the log.

That gives conflict-free sync (devices exchange events and union them by id), rewards that are recomputed when rules change, and a simple way to grow the app.

### Adding a feature

1. Create `src/modules/<name>/`.
2. Declare its events by augmenting `EventMap` in `events.ts`:
   ```ts
   declare module '../../core/events' {
     interface EventMap { 'sleep.night': { hours: number } }
   }
   ```
3. Write its screen, and optionally a `TodayCard`, a `timeline()` for the Today timeline, and a `RewardSource` (XP grants, streaks, achievements).
4. Add it to `MODULES` in `src/modules/registry.ts`. It appears in the nav, on Today, in the day timeline and in the Lair automatically.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # sync, overload, streak and reward tests
npm run build      # typecheck + production build into dist/
npm run icons      # re-render PNG icons from public/favicon.svg
```

Pushing to `main` runs the tests and deploys to GitHub Pages (Settings → Pages → Source: GitHub Actions).
