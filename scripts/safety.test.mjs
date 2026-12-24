// Run with:  npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { isMedical } = await import('../src/lib/trainer/safety.ts');
const { BUILT_IN_MODELS, readModels } = await import('../src/lib/trainer/models.ts');

test('pain, illness and medicine never go to the AI', () => {
  for (const said of [
    'My shoulder hurts when I bench', 'I have knee pain', 'can I train with a sprained ankle?', 'I injured my back',
    'Should I take ibuprofen before the gym', 'I have diabetes, what should I eat', 'I felt dizzy after squats', 'mere ghutne mein dard hai',
  ]) assert.ok(isMedical(said), said);
});

test('ordinary gym talk does', () => {
  for (const said of [
    'How did I do this week?', 'Log 80 kg for 8 on bench', 'No pain no gain! What’s next?', 'Add whey protein to my supplements',
    'Move my gym to 8 PM', 'I am tired, make today lighter', 'My legs are sore', 'What did I eat yesterday?',
  ]) assert.ok(!isMedical(said), said);
});

test('the list of models can only name Gemini models', () => {
  assert.deepEqual(readModels({ models: ['gemini-9-flash', 'gemini-9-flash', 7] }), ['gemini-9-flash']);
  for (const bad of ['https://evil.example/x', '../../files', 'gemini-x:generateContent?key=', 'gpt-9', 'gemini-a/b']) assert.equal(readModels({ models: [bad] }), null, bad);
  for (const bad of [null, {}, { models: 'gemini-9' }, { models: [] }]) assert.equal(readModels(bad), null);
  assert.ok(readModels({ models: Array.from({ length: 50 }, (_, i) => `gemini-${i}`) }).length <= 6);
});

test('the published list is the one built in', () => {
  const file = JSON.parse(readFileSync(new URL('../config/flame-models.json', import.meta.url), 'utf8'));
  assert.deepEqual(readModels(file), BUILT_IN_MODELS);
});
