// When the app asks for your face again. Pure, tested in scripts/lock.test.mjs.
export type LockState = 'open' | 'covered' | 'locked';

// A quick look at a message isn't leaving.
export const AWAY_MS = 60_000;

// Coming back. A workout never locks between sets: the phone goes dark on every
// rest, and it has a lock of its own.
export function onReturn(state: LockState, awayMs: number, inWorkout: boolean): LockState {
  if (state === 'locked') return 'locked';
  // The clock was set back: how long you were away can't be told.
  if (awayMs < 0) return 'locked';
  return awayMs >= AWAY_MS && !inWorkout ? 'locked' : 'open';
}

// What an answer from the iPhone means. No passcode set means there is nothing
// to check against, and a lock without a key would keep you out of your own app.
export type Answer = 'yes' | 'no' | 'no-passcode';
export const opens = (answer: Answer) => answer !== 'no';
