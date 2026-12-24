import type { Ask } from './prompt';

// The one seam between the app and whichever AI answers. To change provider,
// write another file like gemini.ts and point `provider` in trainer.ts at it.
export interface TrainerProvider {
  name: string;
  keyPage: string; // where a free key is made
  // Answers in the JSON shape of ask.schema, already parsed.
  ask: (key: string, ask: Ask, options?: { light?: boolean }) => Promise<unknown>;
}

export type TroubleKind = 'key' | 'region' | 'quota' | 'no-quota' | 'busy' | 'gone' | 'offline' | 'slow' | 'blocked' | 'unclear' | 'unheard';

const MESSAGES: Record<TroubleKind, string> = {
  key: 'Google didn’t accept your key. Check it, or paste a new one.',
  region: 'Google doesn’t offer free Gemini use where you are right now.',
  quota: 'You’ve used up today’s free questions. They reset at midnight Pacific time.',
  'no-quota': 'Google accepted the key, but this account has no free use. Try a key from another Google account.',
  busy: 'The Flame is busy right now. Try again in a minute.',
  gone: 'Google no longer offers the AI models this version of the app knows. Update Caraxes, or try again tomorrow.',
  offline: 'No connection. The Flame needs the internet.',
  slow: 'That took too long. Try again.',
  blocked: 'The Flame couldn’t answer that one. Try asking it another way.',
  unclear: 'The Flame’s answer didn’t come through properly. Try again.',
  unheard: 'The Flame couldn’t make out any words. Tap the mic and say it again.',
};

// Trouble the person can understand and act on.
export class TrainerError extends Error {
  kind: TroubleKind;
  constructor(kind: TroubleKind) {
    super(MESSAGES[kind]);
    this.name = 'TrainerError';
    this.kind = kind;
  }
}
