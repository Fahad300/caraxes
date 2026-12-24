// Run with:  npm test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

process.env.TZ = 'Asia/Karachi';
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { HEADINGS, TEMPLATE, missingFrom, readDate, readHealth } = await import('../src/lib/health.ts');

const NOW = new Date('2026-12-24T12:00:00+05:00');
// What the Shortcut makes of the headings.
const filled = (lists) =>
  Object.entries(HEADINGS)
    .map(([part, heading]) => `${heading}:\n${(lists[part] ?? []).join('\n')}\n`)
    .join('\n');
const sleeps = (...rows) => ({ sleepStart: rows.map((r) => r[0]), sleepEnd: rows.map((r) => r[1]), sleepStage: rows.map((r) => r[2]) });
const times = (n) => [n.logged_on, new Date(n.bed_time).toTimeString().slice(0, 5), new Date(n.wake_time).toTimeString().slice(0, 5), n.duration_minutes];

test('dates as an iPhone writes them', () => {
  const at = new Date(2026, 11, 24, 23, 32).getTime();
  for (const text of [
    '2026-12-24T23:32:00+05:00',
    '2026-12-24T23:32:00+0500',
    '2026-12-24T18:32:00Z',
    '24 Dec 2026 at 11:32\u202fPM',
    'Dec 24, 2026 at 11:32 PM',
    '24 December 2026 at 23:32',
    'Thursday, 24 December 2026 at 11:32:00 pm',
  ]) assert.equal(readDate(text)?.getTime(), at, text);
  assert.equal(readDate('24 Dec 2026 at 12:05 AM')?.getHours(), 0);
  for (const text of ['24/12/2026, 11:32 PM', '03/04/2026 10:00', '2026-12-24', '24 Dec 2026', '31 Feb 2026 at 10:00', 'Asleep', '']) {
    assert.equal(readDate(text), null, text);
  }
});

test('the stages of a night become one night, on the day you woke up', () => {
  const { nights } = readHealth(
    filled(
      sleeps(
        ['2026-12-24T03:10:00+05:00', '2026-12-24T07:04:20+05:00', 'REM'],
        ['2026-12-23T22:40:00+05:00', '2026-12-24T07:30:00+05:00', 'In Bed'],
        ['2026-12-23T23:15:10+05:00', '2026-12-24T03:00:00+05:00', 'Core'],
        ['2026-12-24T03:00:00+05:00', '2026-12-24T03:10:00+05:00', 'Awake'],
        ['2026-12-23T14:00:00+05:00', '2026-12-23T15:10:00+05:00', 'Asleep'], // a nap
      )
    ),
    NOW
  );
  assert.deepEqual(nights.map(times), [['2026-12-24', '23:15', '07:04', 469]]);
});

test('without a watch, the time in bed counts', () => {
  const { nights } = readHealth(
    filled(
      sleeps(
        ['2026-12-22T00:30:00+05:00', '2026-12-22T08:00:00+05:00', 'In Bed'],
        ['2026-12-22T23:00:00+05:00', '2026-12-23T06:30:00+05:00', 'In Bed'],
      )
    ),
    NOW
  );
  assert.deepEqual(nights.map(times), [['2026-12-23', '23:00', '06:30', 450], ['2026-12-22', '00:30', '08:00', 450]]);
});

test('the morning weigh-in of each day, in either unit', () => {
  const { weighIns, nights } = readHealth(
    filled({
      weightDate: ['24 Dec 2026 at 9:00 PM', '23 Dec 2026 at 7:00 AM', '23 Dec 2026 at 9:00 PM'],
      weight: ['80', '84.35', '85.1'],
      weightUnit: ['kg', 'kg', 'kg'],
    }),
    NOW
  );
  assert.deepEqual(nights, []);
  assert.deepEqual(weighIns, [{ logged_on: '2026-12-23', weight_kg: 84.4 }]); // the 24th at 9 PM hasn't happened yet
  const pounds = readHealth(filled({ weightDate: ['2026-12-24T07:00:00+05:00'], weight: ['185,4 lb'] }), NOW).weighIns;
  assert.equal(pounds[0].weight_kg, 84.096);
});

test('nothing found is not an error, and neither is the empty text', () => {
  assert.deepEqual(readHealth(TEMPLATE, NOW), { nights: [], weighIns: [] });
});

test('what can’t be read is refused and says where', () => {
  assert.throws(() => readHealth('a shopping list', NOW), /isn’t from the Shortcut/);
  assert.throws(() => readHealth(filled(sleeps(['24/12/2026, 01:00', '24/12/2026, 08:00', 'Core'])), NOW), /Sleep start.*ISO 8601/s);
  assert.throws(() => readHealth(filled({ sleepStart: ['2026-12-24T01:00:00Z'] }), NOW), /has 1 line and .* has 0/);
  assert.throws(() => readHealth(filled({ weightDate: ['2026-12-24T01:00:00Z'], weight: ['80'] }), NOW), /kg or lb/);
  assert.throws(() => readHealth(filled({ weightDate: ['2026-12-24T01:00:00Z'], weight: ['12'], weightUnit: ['st'] }), NOW), /kg or lb/);
});

test('days you logged yourself stay as they are', () => {
  const found = {
    nights: [{ logged_on: '2026-12-24' }, { logged_on: '2026-12-23' }],
    weighIns: [{ logged_on: '2026-12-24', weight_kg: 84 }],
  };
  assert.deepEqual(missingFrom(found, ['2026-12-24'], ['2026-12-24']), { nights: [{ logged_on: '2026-12-23' }], weighIns: [] });
});
