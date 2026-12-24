// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CLIPS, clipUrl } from '../src/lib/exerciseClips.ts';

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
