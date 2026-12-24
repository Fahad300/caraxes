// Run with:  npm test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const phone = (globalThis.__lock = { answer: 'yes', asked: 0, kept: new Map() });
globalThis.localStorage = {
  getItem: (k) => phone.kept.get(k) ?? null,
  setItem: (k, v) => phone.kept.set(k, v),
  removeItem: (k) => phone.kept.delete(k),
};
const STUBS = {
  react: 'export const useSyncExternalStore = (_, read) => read();',
  './phoneLock': `export const LOCK_AVAILABLE = true;
    export const askPhone = async () => { __lock.asked += 1; if (__lock.answer === 'broken') throw new Error('broken'); return __lock.answer; };`,
};
registerHooks({
  resolve: (specifier, context, next) =>
    STUBS[specifier]
      ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
      : next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { AWAY_MS, onReturn } = await import('../src/lib/lockRule.ts');
let run = 0;
const start = () => import(`../src/lib/appLock.ts?run=${++run}`);

test('coming back', () => {
  assert.equal(onReturn('covered', AWAY_MS - 1, false), 'open');
  assert.equal(onReturn('covered', AWAY_MS, false), 'locked');
  assert.equal(onReturn('covered', AWAY_MS * 60, true), 'open'); // resting between sets
  assert.equal(onReturn('locked', 5, true), 'locked'); // leaving and returning is no way in
  assert.equal(onReturn('covered', -5, false), 'locked'); // the clock was set back
});

test('off until you turn it on, then locked at every start', async () => {
  let app = await start();
  assert.equal(app.useLockState(), 'open');
  app.left();
  assert.equal(app.useLockState(), 'open');
  assert.equal(await app.setLock(true), null);
  assert.equal(app.useLockState(), 'open');

  app = await start();
  assert.equal(app.useLockState(), 'locked');
  phone.answer = 'no';
  await app.unlock();
  assert.equal(app.useLockState(), 'locked');
  assert.equal(await app.setLock(false), null);
  assert.equal(app.useLockOn(), true); // turning it off needs you too
  phone.answer = 'yes';
  await app.unlock();
  assert.equal(app.useLockState(), 'open');
  app.left();
  assert.equal(app.useLockState(), 'covered');
  app.returned(false);
  assert.equal(app.useLockState(), 'open');
});

test('it can never shut you out', async () => {
  let app = await start();
  phone.answer = 'broken';
  await assert.rejects(app.unlock());
  assert.equal(app.useLockState(), 'locked');
  phone.answer = 'no-passcode'; // the passcode was taken off the iPhone since
  await app.unlock();
  assert.equal(app.useLockState(), 'open');
  app.forgetLock();
  assert.equal((await start()).useLockState(), 'open');
  assert.match(await (await start()).setLock(true), /passcode/);
  assert.equal(phone.kept.size, 0);
});
