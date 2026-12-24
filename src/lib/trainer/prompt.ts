// What the trainer is told. Only training, food, water, sleep, supplement and
// weight logs go in: never your name, date of birth or anything else from your
// profile. Pure, tested in scripts/trainer.test.mjs.
import { liftChange, setsByLift, type LiftSet } from '../score';
import { daysAgo } from '../stats';
import { basisFor, dayLog, hasLogs, scoreFor, weekdayOf, type TrainerData } from './days';
import { CHANGES_SCHEMA, COMMAND_RULES, stateText, type AppState } from './commands';
import { SUGGESTIONS_SCHEMA, SUPPLEMENTS, references } from './suggestions';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const RULES = `You are The Flame, the AI personal trainer inside Caraxes, a gym and diet tracking app. You talk to one person about their own logs, which are given below. If they ask who you are, you are The Flame, an AI trainer. Don't introduce yourself otherwise, and don't play a character or make fire jokes.

How to write:
- Simple, direct English in full sentences, like a good coach texting. Be warm but honest. No emojis, no markdown, no headings.
- Use their real numbers. Never invent a number, and never claim progress the logs don't show.
- The app works out the daily score. Explain it if useful, but never give a score of your own.
- "Not logged" means you don't know, not that it didn't happen.

How to suggest:
- At most 3 suggestions, only ones the logs support. None is fine.
- Your own idea for a change to the routine, a target or a supplement must be one of the typed suggestions, because the user has to tap Accept before anything changes. Never say that you have changed something.
- Use the E and D references exactly as listed. Never write a reference in text the user reads; use the exercise's name.
- next_weight: when every planned set reached the top of its rep range, add the smallest useful step (about 2.5 kg, or 1 to 2 kg on small lifts). When reps fell short, keep or lower the weight.
- Food advice goes in an idea: name real foods and rough amounts that close the gap that is left.
- Supplements: only ${Object.keys(SUPPLEMENTS).join(', ')}, only when the logs give a reason, and never one they already take. Never discuss steroids or other drugs as something to take.

Safety:
- You are not a doctor. Never give advice, a swap or an opinion about pain, injury, illness, medicine, pregnancy or an eating disorder. When a message is about one of those, set medical to true, leave everything else empty, and the app answers it.
- Never suggest crash diets, dehydration or training through injury.
- Stay on training, food, recovery and their logs. Politely turn down anything else.`;

const setText = (sets: LiftSet[]) => sets.map((s) => (s.weight > 0 ? `${s.weight}kg x${s.reps}` : `bodyweight x${s.reps}`)).join(', ');
const hours = (minutes: number | null) => (minutes === null ? 'not logged' : `${(minutes / 60).toFixed(1)} h`);
const or = (value: string | number | null | undefined, unit = '') => (value === null || value === undefined ? 'not set' : `${value}${unit}`);

function workoutLines(data: TrainerData, day: string): string[] {
  const log = dayLog(data, day);
  if (log.sets.length === 0) return [log.planned ? `Workout planned (${log.planned.name}), no sets logged.` : 'Rest day.'];
  const lines = [`Workout: ${log.planned?.name ?? 'unplanned'}`];
  const byLift = setsByLift(log.sets);
  for (const [id, sets] of byLift) {
    const plan = log.planned?.lifts.find((l) => l.exerciseId === id);
    const change = liftChange(sets, log.before[id]);
    const last = log.before[id]?.[0];
    lines.push(
      `- ${sets[0].name}: ${setText(sets)}` +
        (plan ? ` (plan ${plan.sets} sets of ${plan.repLow}-${plan.repHigh})` : ' (not in the plan)') +
        (last ? `; last time ${setText(last)}` : '; first time logged') +
        (change === null ? '' : `; best set ${change >= 1 ? '+' : ''}${((change - 1) * 100).toFixed(1)}% against recent average`)
    );
  }
  const missed = log.planned?.lifts.filter((l) => !byLift.has(l.exerciseId)).map((l) => l.name) ?? [];
  if (missed.length) lines.push(`- Planned but not logged: ${missed.join(', ')}`);
  return lines;
}

// Everything the trainer knows, for one day.
export function trainerContext(data: TrainerData, day: string, clock: string | null): string {
  const p = data.profile;
  const log = dayLog(data, day);
  const basis = basisFor(data, day);
  const score = scoreFor(data, day);
  const taken = new Set(data.supplementLogs.filter((s) => s.day === day).map((s) => s.id));
  const { days, entries } = references(data.routine);
  const lines: string[] = [];

  lines.push(`DAY: ${WEEKDAYS[weekdayOf(day) - 1]} ${day}${clock ? `, now ${clock}, so the day is not over` : ', finished'}.`);
  lines.push(
    `GOAL: ${or(p.goal?.replace('_', ' '))}. Target weight ${or(p.targetWeightKg, ' kg')}${p.targetDate ? ` by ${p.targetDate}` : ''}. ` +
      `Targets a day: ${or(p.kcal, ' kcal')}, protein ${or(p.proteinLowG)}-${or(p.proteinHighG, ' g')}, water ${or(p.waterMl, ' ml')}. Session length ${or(p.sessionMinutes, ' min')}.`
  );
  if (p.unit === 'lb') lines.push('UNITS: The logs below are in kg, but this person uses pounds. Write every weight they read in lb. Number fields stay in kg: divide pounds by 2.2046 and keep two decimals.');

  lines.push('', `SCORE FROM THE APP: ${score.score} of 100${score.restDay ? ' (rest day, so training is left out)' : ''}`);
  for (const part of score.parts) lines.push(`- ${part.label}: ${part.points}/${part.max} (${part.note})`);

  lines.push('', 'THIS DAY', ...workoutLines(data, day));
  const foods = data.foods.filter((f) => f.day === day);
  lines.push(
    foods.length
      ? `Food: ${foods.map((f) => `${f.label} (${Math.round(f.proteinG)} g protein${f.kcal === null ? '' : `, ${Math.round(f.kcal)} kcal`})`).join('; ')}`
      : 'Food: nothing logged.'
  );
  if (foods.length && basis.proteinG && log.proteinG < basis.proteinG) {
    lines.push(`Protein still short by ${Math.round(basis.proteinG - log.proteinG)} g.`);
  }
  lines.push(`Water: ${log.waterMl} ml. Sleep last night: ${hours(log.sleepMinutes)}.`);
  lines.push(
    data.supplements.length
      ? `Supplements: ${data.supplements.map((s) => `${s.name}${s.dose ? ` ${s.dose}` : ''} (${taken.has(s.id) ? 'taken' : 'not ticked'})`).join('; ')}`
      : 'Supplements: none on the list.'
  );

  lines.push('', 'THE 7 DAYS BEFORE');
  for (let i = 7; i >= 1; i -= 1) {
    const key = daysAgo(day, i);
    if (!hasLogs(data, key)) {
      lines.push(`- ${key}: nothing logged`);
      continue;
    }
    const d = dayLog(data, key);
    const trained = d.sets.length ? `${d.planned?.name ?? 'workout'}, ${d.sets.length} sets` : d.planned ? 'workout not logged' : 'rest day';
    lines.push(
      `- ${key}: score ${scoreFor(data, key).score}; ${trained}; ${d.meals ? `${Math.round(d.proteinG)} g protein${d.kcal === null ? '' : `, ${Math.round(d.kcal)} kcal`}` : 'food not logged'}; ${d.waterMl} ml; sleep ${hours(d.sleepMinutes)}`
    );
  }
  const weights = data.weights.slice(-8);
  lines.push(`Weigh-ins: ${weights.length ? weights.map((w) => `${w.day} ${w.kg} kg`).join(', ') : 'none'}`);

  lines.push('', 'ROUTINE (references for suggestions)');
  const lastSets = new Map<string, LiftSet[]>();
  for (const s of data.sets) {
    const known = lastSets.get(s.exerciseId) as (LiftSet & { sessionId?: string })[] | undefined;
    if (known && known[0].sessionId === s.sessionId) known.push(s);
    else lastSets.set(s.exerciseId, [s]);
  }
  for (const [ref, d] of days) {
    lines.push(`${ref} ${d.weekday ? WEEKDAYS[d.weekday - 1] : 'No fixed day'}: ${d.name}`);
    for (const [entryRef, { entry, day: owner }] of entries) {
      if (owner !== d) continue;
      const last = lastSets.get(entry.exerciseId);
      lines.push(`  ${entryRef} ${entry.name}, ${entry.sets} sets of ${entry.repLow}-${entry.repHigh}${last ? `, last logged ${setText(last)}` : ''}`);
    }
  }
  return lines.join('\n');
}

export interface Recording {
  mimeType: string;
  base64: string;
}

export interface Ask {
  system: string;
  turns: { role: 'user' | 'trainer'; text: string; audio?: Recording }[];
  schema: object;
}

const text = (description: string) => ({ type: 'string', description });
const list = (description: string) => ({ type: 'array', maxItems: 3, items: { type: 'string' }, description });
const answer = (properties: Record<string, object>) => ({
  type: 'object',
  properties: { ...properties, suggestions: SUGGESTIONS_SCHEMA },
  required: [...Object.keys(properties), 'suggestions'],
});

const system = (data: TrainerData, day: string, clock: string | null) => `${RULES}\n\n=== THEIR LOGS ===\n${trainerContext(data, day, clock)}`;

export function reviewAsk(data: TrainerData, day: string, clock: string | null): Ask {
  const sunday = weekdayOf(day) === 7;
  return {
    system: system(data, day, clock),
    turns: [
      {
        role: 'user',
        text:
          'Review my day. Cover training, food, water, sleep and supplements where they matter, and give me suggestions for tomorrow.' +
          (clock ? ' The day is still going, so also tell me what I can still do tonight.' : '') +
          (sunday ? ' It is Sunday, so also sum up how my week went.' : ''),
      },
    ],
    schema: answer({
      headline: text('The day in at most 8 words, sentence case, no full stop.'),
      summary: text(sunday ? 'Three to five sentences on the day and the week.' : 'Two or three sentences on the day.'),
      good: list('What went well, each at most 12 words. Empty if nothing did.'),
      slipped: list('What slipped or is not logged, each at most 12 words. Empty if nothing did.'),
    }),
  };
}

export function workoutAsk(data: TrainerData, day: string): Ask {
  return {
    system: system(data, day, null),
    turns: [
      {
        role: 'user',
        text: 'I just finished my workout. Comment on my lifts only, against my plan and last time, and say what weight to try next time.',
      },
    ],
    schema: answer({ note: text('Two or three sentences on the lifts.') }),
  };
}

const TURNS_KEPT = 12;
const HEARD = text(
  'Exactly what the user says in the recording, word for word. Write Urdu and Hindi in Latin letters. Empty if there are no words in it; never guess.'
);

export function chatAsk(data: TrainerData, day: string, clock: string, turns: Ask['turns'], state: AppState): Ask {
  const recent = turns.slice(-TURNS_KEPT);
  while (recent[0]?.role === 'trainer') recent.shift();
  return {
    system: `${system(data, day, clock)}\n\n=== WHAT YOU CAN DO ===\n${COMMAND_RULES}\n\n${stateText(state)}`,
    turns: recent,
    schema: answer({
      // First, so everything after it follows from the words that were said.
      ...(recent.at(-1)?.audio ? { heard: HEARD } : {}),
      changes: CHANGES_SCHEMA,
      medical: { type: 'boolean', description: 'True when the message is about pain, an injury, illness, medicine or another medical matter.' },
      reply: text(`Your answer. ${recent.at(-1)?.audio ? 'It is read aloud, so one or two short sentences.' : 'Usually one to four sentences.'}`),
    }),
  };
}

// ----------------------------------------------------------------- answers
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, 3) : []);

export interface ReviewText {
  headline: string;
  summary: string;
  good: string[];
  slipped: string[];
}

export function readReview(raw: any): ReviewText | null {
  const review = { headline: str(raw?.headline), summary: str(raw?.summary), good: strings(raw?.good), slipped: strings(raw?.slipped) };
  return review.summary ? review : null;
}
