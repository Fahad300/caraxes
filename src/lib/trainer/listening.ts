// Works out from the loudness of the microphone when you have finished
// talking. Pure, tested in scripts/commands.test.mjs.
export const LISTEN_EVERY = 100; // ms between two loudness readings

const SILENCE_AFTER = 1600; // a pause this long ends what you said
const NOTHING_AFTER = 8000;
export const LONGEST_RECORDING = 60_000;

const WARM_UP = 4; // readings before the microphone gives real levels
const QUIETEST = -65;
const FAINTEST_VOICE = -48; // a voice near the phone is always louder
const VOICE_OVER_ROOM = 12; // dB
const SPEAKING = 300; // shorter is a knock or a cough

export type Heard = 'waiting' | 'speaking' | 'finished' | 'nothing';

// `levels` in dBFS, one every LISTEN_EVERY. Judged against the room itself, so
// it works in a quiet bedroom and in a loud gym.
export function hear(levels: number[]): Heard {
  const heard = levels.slice(WARM_UP).map((l) => Math.max(QUIETEST, l));
  if (!heard.length) return 'waiting';
  const room = Math.min(...heard);
  const loudest = Math.max(...heard);
  const elapsed = levels.length * LISTEN_EVERY;
  const voice = Math.max(FAINTEST_VOICE, room + Math.max(8, (loudest - room) * 0.4));
  const loud = heard.map((l) => l >= voice);
  if (loudest - room < VOICE_OVER_ROOM || loud.filter(Boolean).length * LISTEN_EVERY < SPEAKING) {
    return elapsed >= NOTHING_AFTER ? 'nothing' : 'waiting';
  }
  const silent = (loud.length - 1 - loud.lastIndexOf(true)) * LISTEN_EVERY;
  return silent >= SILENCE_AFTER || elapsed >= LONGEST_RECORDING ? 'finished' : 'speaking';
}

// 0 to 1, for the bars that show it hears you.
export const loudness = (level: number) => Math.min(1, Math.max(0, (level + 55) / 45));
