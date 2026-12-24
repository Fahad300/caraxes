// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { defaultPair, journeyProblem, photoDay, signed, timeSpan, weightChange, withWeights } = await import('../src/lib/journey.ts');

const row = (id, day, patch = {}) => ({ id, day, waist_cm: null, note: null, photos: [], weight_id: null, ...patch });
const weigh = (id, logged_on, weight_kg) => ({ id, logged_on, weight_kg });

test('entries come newest first with the weight logged that day', () => {
  const list = withWeights([row('a', '2026-01-10'), row('b', '2026-06-01')], [{ dateKey: '2026-01-10', kg: 97 }]);
  assert.deepEqual(list.map((e) => [e.id, e.kg]), [['b', null], ['a', 97]]);
});

test('a weight on an empty day is added to the weight log and belongs to the entry', () => {
  assert.deepEqual(weightChange(null, { day: '2026-01-10', kg: 97 }, []), {
    remove: null, set: { day: '2026-01-10', kg: 97 }, owned: 'new',
  });
});

test('a weigh-in that was already there is corrected, never taken over or removed', () => {
  const log = [weigh('w', '2026-01-10', 97)];
  const entry = { day: '2026-01-10', weight_id: null };
  assert.deepEqual(weightChange(null, { day: '2026-01-10', kg: 97 }, log), { remove: null, set: null, owned: null });
  assert.deepEqual(weightChange(entry, { day: '2026-01-10', kg: 96 }, log), {
    remove: null, set: { day: '2026-01-10', kg: 96 }, owned: null,
  });
  assert.deepEqual(weightChange(entry, { day: '2026-01-10', kg: null }, log), { remove: null, set: null, owned: null });
  assert.equal(weightChange(entry, { day: '2026-02-10', kg: 97 }, log).remove, null);
});

test("an entry's own weigh-in follows a corrected date and goes when cleared", () => {
  const log = [weigh('w', '2026-01-10', 97), weigh('x', '2026-03-01', 95)];
  const entry = { day: '2026-01-10', weight_id: 'w' };
  assert.deepEqual(weightChange(entry, { day: '2026-01-20', kg: 97 }, log), {
    remove: 'w', set: { day: '2026-01-20', kg: 97 }, owned: 'new',
  });
  assert.deepEqual(weightChange(entry, { day: '2026-03-01', kg: 95 }, log), { remove: 'w', set: null, owned: null });
  assert.deepEqual(weightChange(entry, { day: '2026-01-10', kg: null }, log), { remove: 'w', set: null, owned: null });
  assert.deepEqual(weightChange(entry, { day: '2026-01-10', kg: 96 }, log), {
    remove: null, set: { day: '2026-01-10', kg: 96 }, owned: 'w',
  });
});

test('what the form refuses', () => {
  const draft = { id: null, day: '2026-01-10', kg: null, waistCm: null, note: '', photoCount: 1 };
  const check = (patch, typed = {}, entries = []) =>
    journeyProblem({ ...draft, ...patch }, { weight: '', waist: '', ...typed }, entries, '2026-12-24', [30, 300]);
  assert.equal(check({}), null);
  assert.match(check({ day: '' }), /date/);
  assert.match(check({ day: '2026-12-25' }), /future/);
  assert.match(check({ photoCount: 0 }), /Add a photo/);
  assert.equal(check({ photoCount: 0, waistCm: 98 }, { waist: '98' }), null);
  assert.match(check({ kg: 9 }, { weight: '9' }), /Weight/);
  assert.match(check({ kg: null }, { weight: 'abc' }), /Weight/);
  assert.match(check({ waistCm: 20 }, { waist: '20' }), /Waist/);
  assert.match(check({}, {}, [row('a', '2026-01-10')]), /already/);
  assert.equal(check({ id: 'a' }, {}, [row('a', '2026-01-10')]), null);
});

test('the date comes from the photo when it has one', () => {
  assert.equal(photoDay({ DateTimeOriginal: '2026:01:15 09:30:00' }), '2026-01-15');
  assert.equal(photoDay({ DateTimeOriginal: '0000:00:00 00:00:00' }), null);
  assert.equal(photoDay({}), null);
  assert.equal(photoDay(null), null);
});

test('comparing starts on the first and the latest photo', () => {
  const list = withWeights(
    [row('a', '2026-01-10', { photos: ['1'] }), row('b', '2026-05-01', { photos: ['2'] }), row('c', '2026-08-01', { photos: ['3'] }), row('d', '2026-09-01')],
    []
  );
  const pair = defaultPair(list);
  assert.deepEqual([pair.before.id, pair.after.id], ['a', 'c']);
  assert.equal(defaultPair([list[1]]), null);
});

test('changes and time read naturally', () => {
  assert.equal(signed(-3.04, 'kg'), '−3.0\u00a0kg');
  assert.equal(signed(1.5, 'cm'), '+1.5\u00a0cm');
  assert.equal(signed(0.01, 'kg'), 'No change');
  assert.deepEqual([1, 21, 60, 334, 365, 430].map(timeSpan), ['1 day', '3 weeks', '9 weeks', '11 months', '1 year', '1 year 2 months']);
});
