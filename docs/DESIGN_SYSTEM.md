# Design System: Caraxes

One dark system for the whole app, built for daily use at the gym and in the
kitchen. The December 2026 redesign replaced the earlier split between "brand"
and "functional" palettes. Tokens live in `src/lib/theme.ts`.

## Principles

1. **The next action is one tap away.** Home opens on today's workout. The +
   button logs water in place and jumps to every other log. Forms open on your
   last values.
2. **Readable at arm's length.** Live numbers are large, heavy and tabular.
   Touch targets are at least 44pt; the ones used mid-set are 48 to 56pt.
3. **One accent.** Ember means "do this" or "this is progress". Gold means
   "you earned this" and is never used for anything else.
4. **Art sets the mood, never the layout.** Artwork sits at the edge of a card
   or behind a title. It never sits under a number you need to read.

## Colour

| Token | Hex | Use |
|---|---|---|
| `functional.background` | `#0B0B0F` | Screen |
| `functional.elevated` | `#15151C` | Cards (`Panel`) |
| `functional.raised` | `#1D1D26` | Controls inside a card |
| `functional.border` | `#2A2A36` | Hairlines, empty tracks |
| `functional.text` / `textDim` / `textFaint` | `#F2EFE9` / `#A3A3B4` / `#85859A` | Text, by importance |
| `accent.ember` / `emberBright` | `#FF6B2C` / `#FF9144` | Primary action, progress, selection, text links |
| `accent.onEmber` | `#160A03` | Text and icons on ember |
| `accent.emberWash` / `emberLine` | `#1E1410` / `#4A2C1C` | Active set, quick-add buttons |
| `accent.gold` | `#E0A93B` | Records, rank, earned badges |
| `dangerText` | `#F87171` | Errors, destructive actions |

## Type

- **Cinzel Bold** through `Display`, for screen, day and exercise names only.
  Never add `fontWeight` to it.
- **System font** for everything else. 16pt body, 14pt secondary, 13pt
  smallest in content (12pt for chart axes and tab labels).
- Sentence case. No all-caps labels.

## Structure

- Tabs: Home, Routine, Progress, Profile, with quick log in the middle. Routine
  holds your day, the training week and the exercise library.
- Home shows today's workout, then three rings (`DayRings`): routine, protein, water, outside in,
  around the next activity. Their colours (`ringColors`) are the only green and
  blue in the app. The list of the day lives in Routine. Times read as 6:30 PM
  everywhere.
- Badge pictures live in `assets/badges` (512 px), named after the badge id, with
  the same ones at 252 px in `assets/badges/small` for the grid. Save them as
  palette PNGs.
- The workout card on Home is one tap target with a small play button in its
  progress ring, never a full-width button. Workout names are three words at most.
- `Panel` is the only card. `PrimaryButton` is the one main action on a
  screen; `Button` is for actions inside a form.
- The workout shows one exercise at a time. The current set carries the
  steppers, the rest clock sits above the main button, and tapping a finished
  set reopens it with its numbers kept.
- The rest timer survives screen lock through a local notification.

## Meals

- Four meals: breakfast, lunch, snacks, dinner. The Meals page shows each with
  its time from the routine; an empty one offers saved meals and earlier foods.
- A meal in the routine shows a plus, not an empty tick: it opens the meal, and
  logging food is what ticks it. A tick without food says "No food logged".
- Foods are searched in one list, split into Carbs, Fat and Protein. Yours come
  first. Sources and rules: `docs/FOODS.md`.

- An empty meal opens with "Same again?": yesterday's, and your usual one when
  that is something else. One tap logs it.

## Your data

- `src/lib/local/`: tables in memory, mirrored row by row to SQLite. Every write
  goes through `client.ts`, or it reports its rows to `changed()`.
- A new column or table is a new numbered step in `upgrades.ts`. Never change a
  step that has shipped. A copy is made before the steps run, and once a day.
- A save that fails is said on screen (`SaveNotice`) and tried until it works.
  Data that can't be read opens on the last good copy, and says so once.
- The backup (`src/lib/backup/`) is one file with every row and photo, never the
  key. It can be restored from Your data, from Welcome and from the damage
  screen. `scripts/store.test.mjs` and `backup.test.mjs` hold these promises.
- Apple Health comes in through the person's own Shortcut and the clipboard
  (`src/lib/health.ts`): Sideloadly drops the Health permission from an app signed
  with a free Apple ID, and Expo Go has none. It fills empty days only, and shows
  what it found before saving. What can't be read is refused, never guessed.
- The lock (`src/lib/appLock.ts`, `AppLock`) is off until turned on under Privacy
  and lock. It covers everything, never asks during a workout, and opens by itself
  if the iPhone has no passcode, so it can't shut anyone out.
- Counts of use and the list of problems stay on the phone. Never count a food,
  a weight or a word of the chat.

## Workouts and units

- A set is one record. Correcting it changes that record; nothing is removed
  first. Swaps, added sets and the rest timer are kept with the workout.
- A workout belongs to the day it began and can be gone back to for four hours,
  also after midnight. Warm-ups are numbered from 100 and count for nothing.
- Weights are stored in kilograms. Show and read them only through
  `src/lib/units.ts` with `useUnit()`.

## Before bed

- Everyone starts with one item, today's score. Personal lists belong to the
  person's data, never to the code: the repository is public.

- One activity in the routine with one reminder, which names what is left. It
  opens the list (`/bedtime`); the activity is done once the list is.
- An item tied to a supplement is ticked on the supplement list, never twice.
- With The Flame's report on the list, its separate daily reminder stays off,
  unless it has a time of its own.
- A supplement can be taken after a meal (`remind_after`): it reminds 10 minutes
  after that meal is logged, or an hour after the meal's time when it isn't. The
  general supplements reminder leaves those out.
- Until 5 AM it is still the evening before (`eveningOf` in `src/lib/plan.ts`).

## Your journey and photos

- A journey entry is one day: up to four photos, waist and a note. Its weight is
  the weight log's entry for that day, never a copy (`weightChange` in
  `src/lib/journey.ts`). Clearing or moving an entry only ever removes a
  weigh-in the entry itself added.
- Photos are files in the app's own folder (`src/lib/photoFiles.ts`); the data
  holds only their names. They never leave the phone: not to The Flame, not to
  the repository. Never add a photo, its name or the journey to `prompt.ts`.
- Then and now opens on the first and latest photo. Changes are shown as plain
  numbers in the text colour, not red or green: the goal may be to gain.
- The profile photo sits above the name on Profile. The warrior stays.

## Charts

One series, one hue. The line's x axis is real time. The latest value is always
written out, and dragging a finger reads any day. A chart with no data is
replaced by a sentence, not an empty grid.

## The Flame, the AI trainer

- Its name is The Flame, on every screen and in notifications. Say once, at
  setup, that it is an AI. In the code it is still `trainer`.
- It floats over the app (`FloatingFlame`, drawn once in the root layout) and
  opens the trainer. It rests above the tab bar at the left edge, away from row buttons, and can be
  dragged along either side. It steps aside for its own screens, a workout,
  setup, sheets, the keyboard and screens with a button fixed to the bottom
  (`src/lib/trainer/flame.ts`). End every scrolling screen it shows on with
  `FLAME_ROOM_TABS` or `FLAME_ROOM`, so the last row is never under it.
- `FlameFace` is the one looping animation in the app, asked for by the owner:
  it hovers, light runs along its circuits, and it quickens while it waits for
  an answer. Reduce Motion keeps it still. Don't loop anything else.
- The daily score is worked out by the app (`src/lib/score.ts`), never by the
  AI. What a day is measured against is kept once the day is over, so changing
  the plan never rewrites an old score.
- The AI only suggests. Every change passes the checks in
  `src/lib/trainer/suggestions.ts`, the card is written by the app from the
  checked change, and nothing is applied before Accept.
- What you tell it to do (typed or spoken) goes the same way: the checks are in
  `src/lib/trainer/commands.ts`, `ChangeCard` lists what will change in the
  app's own words, and `src/lib/trainer/actions.ts` writes it only after Confirm
  or a plain yes to the card on screen. Something new in the app that can be
  added, changed or ticked belongs in those two files too.
- Voice: it listens only after the microphone is tapped (or the floating Flame
  held), shows that it does with bars that follow the voice, and stops by
  itself. What was asked out loud is answered out loud. The recording goes to
  the AI and is then deleted.
- It works only after agreeing to what is sent, and from 18 (`access.ts`). When
  what is sent changes, `privacyText.ts` and `docs/PRIVACY.md` change with it.
- Pain, illness and medicine get a fixed answer and are not sent (`safety.ts`).
- The models it asks are read from `config/flame-models.json` on the main branch,
  so a retired one can be replaced without a new version of the app.
- `src/lib/trainer/prompt.ts` decides what leaves the phone. Never add the
  name, date of birth or height.
- The key lives in the Keychain (`src/lib/trainer/key.ts`). Never put a key in
  the code: the repository is public.
- To change the AI, write another `provider.ts` implementation and swap one
  line in `src/lib/trainer/trainer.ts`.

## Rewards

Rules live in `src/lib/stats.ts` as pure functions of what was logged, tested
in `scripts/*.test.mjs` (`npm test`). XP, ranks and records are derived from the
logs, so undoing a set takes back what it earned.

- Finishing the planned sets pays, so extra sets earn nothing.
- A badge is kept from the day it is earned (`useBadges.ts`) and comes up over
  whatever is on screen, with a sound (`BadgeParty`), a few seconds after the log
  that earned it. Several come one after the other. Badges found in old logs stay
  quiet. The sound mixes with music and respects the silent switch.
- A past day is measured against the targets it had then.
- One missed day in seven doesn't end a streak. It isn't counted either.
- On a busy day only the workout, protein and the weigh-in count for the score.
- Only the gym, dinner and bedtime remind you from the start.

### App icon and onboarding art

The app icon is the dragon with the dumbbell in flames, supplied by the project
owner (2026-12-23), cut out of its frame: iOS rounds the corners itself, so
`icon.png` is a full square with no transparency. From the same cut-out:
`splash-icon.png` and `logo.png` (transparent), `favicon.png` and the
`android-icon-*` set.

Onboarding carries the owner's painted face (`assets/onboarding/face.jpg`)
through `FaceArt.tsx`: full screen on Welcome, and only the eye across the top of
each step. Words never sit on the bright part; it fades to black under them.

### Onboarding motion

The "no decorative motion" rule below governs the functional UI. Brand screens
get the following, and nothing else. All of it is state-driven except the two
one-shot moments.

**Allowed**
- Direction-aware step transition (forward slides in, back reverses)
- Progress indicator fill
- Selection (card or chip select / deselect)
- Target-date field reveal and collapse
- Validation error
- Submit: pending → done
- Press feedback
- One-shot: the welcome entrance (once per launch)
- One-shot: a count-up on the first reveal of the Targets step

**Banned:** loops, parallax, confetti, ambient or background motion, and
staggered entrances on every step.

**Durations** (`src/lib/motion.ts`)

| Token | ms | Used for |
|---|---|---|
| fast | 150 | color changes, selection, press release |
| base | 220 | reveal / collapse, progress fill |
| slow | 320 | step transition |
| entrance | ≤400 | welcome entrance (ceiling) |
| countUp | ≤600 | Targets count-up (ceiling) |

Press and selection use critically damped springs with overshoot clamped:
pressed controls settle to 0.97 scale in about 150 ms and never visibly
overshoot.

**Reduce Motion** (system setting): translate and scale animations are off and
the one-shot moments are skipped (the count-up shows its final value at once);
color and opacity changes are instant or 100 ms at most.

**Haptics** (`src/lib/haptics.ts`): selection when a choice changes, a light tap
on buttons, success / error on submit. Fire-and-forget; never required.

The one other entrance is the finished-workout summary, which plays once.
