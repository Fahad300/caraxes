// Google Gemini, on its free tier. Request format:
// https://ai.google.dev/gemini-api/docs/generate-content/structured-output
import { modelNames } from './models';
import type { Ask } from './prompt';
import { TrainerError, type TrainerProvider, type TroubleKind } from './provider';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

// In late 2026 the free tier gave about 20 requests a day on the first model
// and 500 on each Flash-Lite, so when one runs out the next one takes over.
const TIMEOUT_MS = 45_000;
const REST_MS = 10 * 60_000; // how long to leave a used-up model alone
const resting = new Map<string, number>();

// A recording goes in as it is: https://ai.google.dev/gemini-api/docs/audio
const partsOf = ({ text, audio }: Ask['turns'][number]) =>
  audio
    ? [{ inlineData: { mimeType: audio.mimeType, data: audio.base64 } }, { text: 'I said this out loud. Listen to it and answer.' }]
    : [{ text }];

async function post(model: string, key: string, ask: Ask): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${BASE}${model}:generateContent`, {
      method: 'POST',
      // In a header, never the address, so the key can't end up in a log.
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: abort.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: ask.system }] },
        contents: ask.turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'model', parts: partsOf(t) })),
        generationConfig: {
          responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: ask.schema } },
          thinkingConfig: { thinkingLevel: 'LOW' },
          maxOutputTokens: 8192,
        },
      }),
    });
  } catch {
    throw new TrainerError(abort.signal.aborted ? 'slow' : 'offline');
  } finally {
    clearTimeout(timer);
  }
}

// Which trouble an error response means.
function troubleOf(status: number, body: any): TroubleKind {
  const message = String(body?.error?.message ?? '');
  if (status === 429) {
    if (/limit: 0\b/.test(message)) return 'no-quota';
    return /PerMinute/.test(JSON.stringify(body?.error?.details ?? '')) ? 'busy' : 'quota';
  }
  if (status === 404) return 'gone'; // the model, not the page
  if (/location is not supported/i.test(message)) return 'region';
  if (status === 401 || status === 403 || /api key/i.test(message)) return 'key';
  return 'busy';
}

export const gemini: TrainerProvider = {
  name: 'Google Gemini',
  keyPage: 'https://aistudio.google.com/apikey',

  async ask(key, ask, options) {
    try {
      return await askModels(await modelNames(), key, ask, options);
    } catch (e) {
      if (!(e instanceof TrainerError) || e.kind !== 'gone') throw e;
      // All of them were retired: the list may know newer ones.
      return askModels(await modelNames(true), key, ask, options);
    }
  },
};

async function askModels(names: string[], key: string, ask: Ask, options?: { light?: boolean }): Promise<unknown> {
  const now = Date.now();
  const models = options?.light && names.length > 1 ? names.slice(1) : names;
  const awake = models.filter((m) => (resting.get(m) ?? 0) <= now);
  // With some models resting, the others being retired isn't the whole story.
  let trouble: TroubleKind = awake.length && awake.length < models.length ? 'quota' : 'gone';

  for (const model of awake.length ? awake : models) {
    const response = await post(model, key, ask);
    const body: any = await response.json().catch(() => null);

    if (!response.ok) {
      const found = troubleOf(response.status, body);
      if (found === 'key' || found === 'region') throw new TrainerError(found);
      // One retired model says nothing about the others.
      if (found !== 'gone') trouble = found;
      if (response.status === 429) resting.set(model, now + REST_MS);
      continue;
    }

    const candidate = body?.candidates?.[0];
    if (body?.promptFeedback?.blockReason || /SAFETY|BLOCK|PROHIBITED/.test(candidate?.finishReason ?? '')) {
      throw new TrainerError('blocked');
    }
    const text = (candidate?.content?.parts ?? [])
      .filter((p: any) => !p.thought)
      .map((p: any) => p.text ?? '')
      .join('');
    try {
      return JSON.parse(text);
    } catch {
      trouble = 'unclear'; // cut off or not JSON; the next model may do better
    }
  }
  throw new TrainerError(trouble);
}
