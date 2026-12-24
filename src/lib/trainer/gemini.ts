// Google Gemini, on its free tier. Request format:
// https://ai.google.dev/gemini-api/docs/generate-content/structured-output
import type { Ask } from './prompt';
import { TrainerError, type TrainerProvider, type TroubleKind } from './provider';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

// Best first. In late 2026 the free tier gave about 20 requests a day on Flash
// and 500 on each Flash-Lite, so when Flash runs out the next one takes over.
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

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
  if (/location is not supported/i.test(message)) return 'region';
  if (status === 401 || status === 403 || /api key/i.test(message)) return 'key';
  return 'busy';
}

export const gemini: TrainerProvider = {
  name: 'Google Gemini',
  keyPage: 'https://aistudio.google.com/apikey',

  async ask(key, ask, options) {
    const now = Date.now();
    const models = MODELS.slice(options?.light ? 1 : 0);
    const awake = models.filter((m) => (resting.get(m) ?? 0) <= now);
    let trouble: TroubleKind = 'busy';

    for (const model of awake.length ? awake : models) {
      const response = await post(model, key, ask);
      const body: any = await response.json().catch(() => null);

      if (!response.ok) {
        trouble = troubleOf(response.status, body);
        if (trouble === 'key' || trouble === 'region') throw new TrainerError(trouble);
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
  },
};
