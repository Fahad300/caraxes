# Profile & onboarding spec

Status: steps 1-5 are built (database, calculations, onboarding screens,
routing gate, profile screen). Step 6 (delete account) has its screen built but
its migration is not applied yet. The onboarding UI is being rebuilt as a
polished, card-based flow (UI layer only: no schema, field or step changes).
Everything else in the app reads from the profile, so it was built first and in
small steps.

## Decisions

| Question | Decision |
|---|---|
| Targets | Calculated from your stats, editable afterwards |
| Units | Metric only (kg, cm). No unit setting |
| Onboarding | Mandatory before the home screen |
| Program | Onboarding assigns the current Upper/Lower split (no picker) |

## Rules

- Every field must drive something visible in the app. No field is asked for
  "just in case".
- **Current weight is not a profile field.** It is the latest `weight_entries`
  row. Onboarding writes the first one.
- **The program is not a profile field.** It is the active routine. Training
  and rest days come from the routine's weekdays.
- Stored targets are the source of truth. Formulas only *suggest* values
  (at onboarding, and on "Recalculate"); the user can overwrite any of them.
- Extend the existing `profiles` table. Time-series data stays in its own
  tables (`weight_entries` now; measurements and photos later).

## Fields

Existing columns on `profiles`: `display_name`, `protein_target_low_g`,
`protein_target_high_g`, `water_target_ml`, `seeded_at`.

New columns:

| Column | Type / check | Asked in | Drives |
|---|---|---|---|
| `sex` | `'male' \| 'female'` | About you | BMR formula |
| `date_of_birth` | date, age 16-90 | About you | BMR formula |
| `height_cm` | numeric, 120-230 | About you | BMR formula |
| `goal_type` | `fat_loss \| recomp \| bulk \| maintain` | Goal | Calorie adjustment, protein range |
| `target_weight_kg` | numeric, 30-300 | Goal | Weight card, pace |
| `target_date` | date, future, null for recomp/maintain | Goal | Weekly pace |
| `activity_level` | `sedentary \| light \| moderate \| very_active` | Training | TDEE multiplier |
| `session_minutes` | int, 30-180, default 90; set in steps of 15 | Training | Workout time budget |
| `calorie_target` | int | Targets | Calorie card |
| `week_start` | smallint 1-7, default 1 (Mon); the database accepts 1-7, but onboarding and the profile screen offer Monday, Saturday or Sunday only | Preferences | Week strip, weekly averages |
| `default_rest_seconds` | int 0-600, default 90 | Preferences | Fallback rest timer |
| `onboarded_at` | timestamptz, null until finished | - | Route gate |

### Edit limits (as implemented)

What onboarding and the profile screen accept. The database enforces the
column ranges above; the rest are checked in the app.

| Field | Limit |
|---|---|
| Calories per day | 800-10,000 |
| Protein range (g) | each greater than 0, and the top at least the bottom; no upper bound |
| Water per day | 500-10,000 ml |
| Height | 120-230 cm |
| Weight (current and target) | 30-300 kg |
| Age | 16-90, from date of birth |
| Rest timer | 0-600 s, in steps of 15 |

Not asked (deferred): carbs/fat targets, measurements, progress photos,
injuries, reminders, theme, data export.

## Calculations (`src/lib/targets.ts`, pure functions)

1. **BMR** (Mifflin-St Jeor): `10*kg + 6.25*cm - 5*age + 5` (male) or `- 161` (female).
2. **TDEE** = BMR x activity: sedentary 1.2, light 1.375, moderate 1.55, very active 1.725.
3. **Weekly pace** (kg/week):
   - Fat loss / bulk with a target weight and a future date:
     `(target - current) / weeks_remaining`, where under one week left counts
     as one week.
   - Otherwise (no target or date, date today or past, or the target points
     the wrong way for the goal): fat loss -0.5, bulk +0.25. The UI is told
     the default was used.
   - Maintain / recomp: 0, and any target weight is ignored.
   - Clamped to fat loss >= -1.0% of body weight per week and bulk <= +0.5%.
     The UI is told when the requested pace was clamped.
4. **Calories** = TDEE + pace x 7700 / 7, with deficit capped at 25% of TDEE,
   surplus at 15%, and a floor of 1500 (male) / 1200 (female). The result is
   rounded to the nearest 10 kcal, and the UI is told which cap or floor applied.
5. **Protein** (g per kg of current weight, rounded to 5 g):
   fat loss / recomp 1.8-2.3, bulk / maintain 1.6-2.2.
6. **Water** = 35 ml per kg, rounded to 250 ml.

The Targets step shows each number with the one-line reason beside it and
a warning when the requested pace had to be clamped.

Tests: `node --test scripts/targets.test.mjs` (worked examples computed by
hand from the rules above).

## Onboarding flow

Five steps, one screen each, back allowed, a 5-segment progress indicator:

1. **About you** - name, sex, date of birth, height
2. **Goal** - goal type, current weight, target weight, target date (optional).
   The target date is picked from presets (8, 12, 16 or 24 weeks from today)
   or typed as a custom date; the date of birth is typed as DD/MM/YYYY.
3. **Training** - activity level, session length (your split is assigned automatically)
4. **Targets** - calculated calories / protein / water, each editable
5. **Preferences** - week start day (Monday, Saturday or Sunday), default rest timer

Finishing calls one database function, `complete_onboarding(...)`, which in a
single transaction: updates the profile, inserts the first weight entry,
runs `seed_default_data` (assigns the current split + supplements) and sets
`onboarded_at`. Nothing is half-saved if it fails.

## Routing gate

- Signed out: welcome / sign-in
- Signed in, `onboarded_at` is null: onboarding
- Signed in, onboarded: home

The splash stays up until the profile has loaded, so nobody flashes the wrong
screen. Existing accounts (including the test user) go through onboarding once.

## Build steps (each one reviewed before the next)

1. Database: migration for the new columns + `complete_onboarding`, regenerate types
2. `targets.ts` calculations, checked against hand-worked examples
3. Onboarding screens (steps 1-5)
4. Routing gate and splash hold
5. Profile screen: view/edit every field, "Recalculate", sign out
6. Delete account (security-definer function; required by Apple for apps with sign-in)

Home cards come after the profile, reading targets from it.
