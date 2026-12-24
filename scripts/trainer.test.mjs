// Run with:  node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { basisFor, dayLog, recentScores, scoreFor } = await import('../src/lib/trainer/days.ts');
const { checkSuggestions, describe, matchExercise } = await import('../src/lib/trainer/suggestions.ts');
const { chatAsk, readReview, reviewAsk, trainerContext, workoutAsk } = await import('../src/lib/trainer/prompt.ts');
const { gemini } = await import('../src/lib/trainer/gemini.ts');

const CATALOG = JSON.parse(readFileSync(new URL('../src/data/exercise-catalog.json', import.meta.url), 'utf8')).map((e) => ({
  id: `catalog:${e.id ?? e.external_id}`,
  name: e.name,
}));

const WED = '2026-12-23';
const entry = (id, exerciseId, name, sets = 3) => ({ id, exerciseId, name, sets, repLow: 8, repHigh: 10 });
const DATA = {
  sessions: [
    { id: 's1', routineDayId: 'pull', name: 'Pull', day: '2026-12-16' },
    { id: 's2', routineDayId: 'pull', name: 'Pull', day: WED },
  ],
  sets: [
    ...[8, 8, 8].map((reps) => ({ sessionId: 's1', exerciseId: 'row', name: 'Seated row', weight: 50, reps, loggedAt: '2026-12-16T18:00:00Z' })),
    ...[10, 10, 10].map((reps) => ({ sessionId: 's2', exerciseId: 'row', name: 'Seated row', weight: 50, reps, loggedAt: '2026-12-23T18:00:00Z' })),
  ],
  foods: [{ day: WED, label: 'Chicken and rice', proteinG: 60, kcal: 700 }],
  water: [{ day: WED, ml: 2000 }],
  sleep: [{ day: WED, minutes: 430 }],
  weights: [{ day: '2026-12-20', kg: 94 }],
  supplements: [{ id: 'c', name: 'Creatine', dose: '5 g', timing: null }],
  supplementLogs: [{ id: 'c', day: WED }],
  kept: {},
  routine: [
    { id: 'push', name: 'Push', weekday: 1, entries: [entry('p1', 'bench', 'Bench press')] },
    { id: 'pull', name: 'Pull', weekday: 3, entries: [entry('l1', 'row', 'Seated row'), entry('l2', 'curl', 'EZ bar curl')] },
  ],
  profile: { goal: 'fat_loss', targetWeightKg: 85, targetDate: null, sessionMinutes: 90, kcal: 2200, proteinLowG: 155, proteinHighG: 195, waterMl: 3000 },
};
const NOTHING = {
  today: WED, evening: WED, nowMinute: 1260, foods: [], savedMeals: [], foodLogs: [], water: [], weights: [], sleep: [], supplements: [], taken: [],
  bedtime: [], bedtimeLogs: [], plan: [], planChanges: [], workout: [], sets: [], review: { remind: true, minute: null }, targetWeightKg: 85,
};
let n = 0;
const check = (...raw) => checkSuggestions(raw.map((r) => ({ reason: 'Because.', ...r })), DATA, CATALOG, () => `id${(n += 1)}`);
const action = (raw) => check(raw)[0]?.action;

test('a day is matched to its plan, its session and what came before', () => {
  const log = dayLog(DATA, WED);
  assert.equal(log.planned.name, 'Pull');
  assert.equal(log.sets.length, 3);
  assert.equal(log.before.row.length, 1);
  assert.equal(dayLog(DATA, '2026-12-16').before.row.length, 0);
});

test('training another day’s workout is measured against that workout', () => {
  const moved = { ...DATA, sessions: [DATA.sessions[0], { ...DATA.sessions[1], day: '2026-12-21' }] };
  assert.equal(dayLog(moved, '2026-12-21').planned.name, 'Pull');
});

test('changing the plan later leaves a kept day’s score alone', () => {
  const before = scoreFor(DATA, WED).score;
  const kept = { [WED]: basisFor(DATA, WED) };
  const edited = structuredClone({ ...DATA, kept });
  edited.routine[1].entries[0].sets = 6;
  edited.profile.proteinLowG = 250;
  assert.equal(scoreFor(edited, WED).score, before);
  assert.notEqual(scoreFor({ ...edited, kept: {} }, WED).score, before);
});

test('days without logs have no score', () => {
  const week = recentScores(DATA, WED);
  assert.equal(week.length, 7);
  assert.equal(week[0].score, null);
  assert.equal(week[6].score, scoreFor(DATA, WED).score);
});

test('the trainer is told the logs and the score, and nothing that identifies you', () => {
  const text = trainerContext(DATA, WED, '9:00 PM');
  assert.match(text, /Seated row: 50kg x10, 50kg x10, 50kg x10 \(plan 3 sets of 8-10\); last time 50kg x8/);
  assert.match(text, /Planned but not logged: EZ bar curl/);
  assert.match(text, /Protein still short by 95 g/);
  assert.match(text, new RegExp(`SCORE FROM THE APP: ${scoreFor(DATA, WED).score} of 100`));
  assert.match(text, /D2 Wednesday: Pull\n {2}E2 Seated row/);
  assert.doesNotMatch(text, /undefined|NaN|null|\bs1\b/);
});

test('it knows its name, and that it is an AI', () => {
  assert.match(reviewAsk(DATA, WED, null).system, /You are The Flame, the AI personal trainer/);
});

test('an empty app still makes a sensible brief', () => {
  const none = { sessions: [], sets: [], foods: [], water: [], sleep: [], weights: [], supplements: [], supplementLogs: [], kept: {}, routine: [] };
  const profile = Object.fromEntries(Object.keys(DATA.profile).map((k) => [k, null]));
  assert.doesNotMatch(trainerContext({ ...none, profile }, WED, null), /undefined|NaN|null/);
});

test('ideas that fit become changes, written by the app', () => {
  const lift = action({ type: 'next_weight', exercise: 'E2', weightKg: 52.5, reps: 8 });
  assert.deepEqual(describe(lift), { title: 'Seated row, next time', detail: '52.5 kg for 8 reps' });
  const edit = action({ type: 'edit_exercise', exercise: 'e2', sets: 4 });
  assert.equal(describe(edit).detail, '4 sets of 8-10, instead of 3 sets of 8-10');
  const swap = action({ type: 'swap_exercise', exercise: 'E1', newExercise: 'Dumbbell Bench Press' });
  assert.equal(swap.toName, 'Dumbbell Bench Press');
  assert.equal(action({ type: 'daily_target', target: 'water', value: 3500 }).to, 3500);
  assert.equal(action({ type: 'supplement', supplement: 'Vitamin D3' }).dose, 'As on the label');
});

test('ideas that don’t fit are dropped', () => {
  const bad = [
    { type: 'next_weight', exercise: 'E2', weightKg: 80, reps: 8 }, // a leap
    { type: 'next_weight', exercise: 'E1', weightKg: 60, reps: 8 }, // never lifted
    { type: 'next_weight', exercise: 'E9', weightKg: 52, reps: 8 }, // not in the routine
    { type: 'edit_exercise', exercise: 'E2', sets: 3 }, // no change
    { type: 'edit_exercise', exercise: 'E2', sets: 8 },
    { type: 'edit_exercise', exercise: 'E2', repLow: 12, repHigh: 6 },
    { type: 'swap_exercise', exercise: 'E2', newExercise: 'Moon walking' },
    { type: 'remove_exercise', exercise: 'E1' }, // the day's only exercise
    { type: 'daily_target', target: 'calories', value: 900 },
    { type: 'daily_target', target: 'sleep', value: 8 },
    { type: 'supplement', supplement: 'Creatine monohydrate' }, // already taken
    { type: 'supplement', supplement: 'Trenbolone' },
    { type: 'delete_everything' },
    { type: 'idea', reason: ' ' },
  ];
  for (const raw of bad) assert.equal(action(raw), undefined, JSON.stringify(raw));
  assert.deepEqual(checkSuggestions('nope', DATA, CATALOG, String), []);
  assert.deepEqual(checkSuggestions([null, 4], DATA, CATALOG, String), []);
});

test('at most three, without repeats', () => {
  const idea = (reason) => ({ type: 'idea', reason });
  assert.equal(check(idea('a'), idea('a'), idea('b'), idea('c'), idea('d')).length, 3);
});

test('everyday names find the right exercise', () => {
  const find = (name) => matchExercise(name, CATALOG)?.name;
  assert.equal(find('Incline Dumbbell Press'), 'Incline Dumbbell Press');
  assert.equal(find('Wide Grip Lat Pull-down'), 'Wide-Grip Lat Pulldown');
  assert.equal(find('Face Pulls'), 'Face Pull');
  assert.equal(find('Underwater basket weaving'), undefined);
});

test('a chat starts on a question and stays short', () => {
  const turns = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? 'trainer' : 'user', text: String(i) }));
  const sent = chatAsk(DATA, WED, '9:00 PM', turns, NOTHING).turns;
  assert.equal(sent[0].role, 'user');
  assert.equal(sent.at(-1).text, '30');
  assert.ok(sent.length <= 12);
});

test('a review without a summary is no review', () => {
  assert.equal(readReview({ headline: 'x' }), null);
  assert.equal(readReview(null), null);
  assert.deepEqual(readReview({ summary: ' ok ', good: ['a', 3, ''] }), { headline: '', summary: 'ok', good: ['a'], slipped: [] });
});

// ------------------------------------------------------------------ Gemini
const reply = (status, body) => ({ ok: status === 200, status, json: async () => body });
const said = (text, extra = {}) => reply(200, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] }, ...extra }] });
async function withReplies(replies, run) {
  const real = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, init) => {
    // The list of models isn't there; the built-in names are used.
    if (url.endsWith('flame-models.json')) return reply(404, {});
    sent.push({ url, init });
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  try {
    return { result: await run().then((value) => ({ value }), (error) => ({ error })), sent };
  } finally {
    globalThis.fetch = real;
  }
}
const ASK = workoutAsk(DATA, WED);
const run = () => gemini.ask('SECRET', ASK);
const limited = (message, details) => reply(429, { error: { message, details } });

test('the key travels in a header, never in the address or body', async () => {
  const { result, sent } = await withReplies([said('{"note":"Good"}')], run);
  assert.deepEqual(result.value, { note: 'Good' });
  assert.equal(sent[0].init.headers['x-goog-api-key'], 'SECRET');
  assert.ok(!sent[0].url.includes('SECRET') && !sent[0].init.body.includes('SECRET'));
});

test('a wrong key and a dropped connection stop at once', async () => {
  const wrong = await withReplies([reply(400, { error: { message: 'API key not valid. Please pass a valid API key.' } })], run);
  assert.equal(wrong.result.error.kind, 'key');
  assert.equal(wrong.sent.length, 1);
  const offline = await withReplies([new TypeError('Network request failed')], run);
  assert.equal(offline.result.error.kind, 'offline');
});

test('a refused question says so', async () => {
  const { result } = await withReplies([reply(200, { promptFeedback: { blockReason: 'SAFETY' } })], run);
  assert.equal(result.error.kind, 'blocked');
});

test('an overloaded or garbled model hands over to the next', async () => {
  const { result, sent } = await withReplies([reply(503, {}), said('{"note":"cut o'), said('{"note":"Here"}')], run);
  assert.equal(result.value.note, 'Here');
  assert.equal(new Set(sent.map((s) => s.url)).size, 3);
});

test('used-up models are skipped, and running out everywhere is explained', async () => {
  const day = [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }];
  const first = await withReplies([limited('Quota exceeded', day), said('{"note":"Lite"}')], run);
  assert.equal(first.result.value.note, 'Lite');
  const second = await withReplies([said('{"note":"Again"}')], run);
  assert.match(second.sent[0].url, /flash-lite/);
  const out = await withReplies([limited('Quota exceeded', day), limited('Quota exceeded', day)], run);
  assert.equal(out.result.error.kind, 'quota');
  const none = await withReplies([1, 2, 3].map(() => limited('Quota exceeded, limit: 0, model: x', day)), run);
  assert.equal(none.result.error.kind, 'no-quota');
});

test('a retired model is passed over, and only all of them gone says so', async () => {
  const askFresh = async (replies) => {
    const later = Date.now() + 60 * 60_000; // past any resting from the tests above
    const now = Date.now;
    Date.now = () => later;
    try {
      return await withReplies(replies, run);
    } finally {
      Date.now = now;
    }
  };
  const next = await askFresh([reply(404, {}), said('{"note":"Newer"}')]);
  assert.equal(next.result.value.note, 'Newer');
  const gone = await askFresh(Array.from({ length: 6 }, () => reply(404, {})));
  assert.equal(gone.result.error.kind, 'gone');
});

test('the review asks for the week on Sundays', () => {
  assert.match(reviewAsk(DATA, '2026-12-20', null).turns[0].text, /week/);
  assert.doesNotMatch(reviewAsk(DATA, WED, null).turns[0].text, /week/);
});
