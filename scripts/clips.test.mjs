// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { newPhone, startApp } from './support/phone.mjs';

newPhone();
const load = startApp();
const { CLIPS, clipUrl } = await load('exerciseClips');
const { YOUTUBE, playerPage } = await load('youtube');
const { exerciseMeta } = await load('exerciseMeta');
const { PROGRAM } = await load('program');

const catalog = JSON.parse(readFileSync(new URL('../src/data/exercise-catalog.json', import.meta.url), 'utf8'));
const ids = new Set(catalog.map((e) => e.external_id));

test('every clip belongs to an exercise in the catalog', () => {
  assert.deepEqual(Object.keys(CLIPS).filter((id) => !ids.has(id)), []);
});

test('a clip has a fixed address, and no clip is null', () => {
  assert.equal(
    clipUrl('Leg_Press'),
    'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/leg-press.mp4'
  );
  assert.equal(clipUrl('Not_An_Exercise'), null);
  assert.equal(clipUrl(null), null);
});

test('every exercise of the starting routine has a video', () => {
  const names = PROGRAM.flatMap((d) => d.exercises.map((e) => e.name));
  assert.ok(names.length > 30);
  assert.deepEqual(names.filter((n) => !exerciseMeta(null, n).clip && !exerciseMeta(null, n).youtube), []);
  assert.deepEqual(names.filter((n) => !exerciseMeta(null, n).images.length || !exerciseMeta(null, n).instructions.length), []);
});

test('a YouTube video is for an exercise in the catalog that has no clip', () => {
  assert.deepEqual(Object.keys(YOUTUBE).filter((id) => !ids.has(id) || CLIPS[id]), []);
  for (const v of Object.values(YOUTUBE)) assert.match(v.id, /^[\w-]{11}$/);
  assert.match(playerPage('7FwGZ8qY5OU', false), /videoId:'7FwGZ8qY5OU'[^]*autoplay:0/);
});
