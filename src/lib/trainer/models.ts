// Which Google models to ask, best first. Google retires them now and then, so
// the names come from a small public file and a new one needs no new version of
// the app. These are used until it has been read, or if it can't be.
export const BUILT_IN_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const LIST = 'https://raw.githubusercontent.com/Fahad300/caraxes/main/config/flame-models.json';
const KEPT_AS = 'caraxes:flame-models';
const FRESH_MS = 24 * 60 * 60_000;
const WAIT_MS = 4000;
const NAME = /^gemini-[a-z0-9.-]{1,60}$/;

// Only names that look like a Gemini model, so the file can never point the
// app, or your key, anywhere else. Pure, tested in scripts/safety.test.mjs.
export function readModels(raw: unknown): string[] | null {
  const list = (raw as { models?: unknown } | null)?.models;
  if (!Array.isArray(list)) return null;
  const names = [...new Set(list.filter((m): m is string => typeof m === 'string' && NAME.test(m)))].slice(0, 6);
  return names.length ? names : null;
}

interface Kept {
  at: number;
  models: string[];
}

function kept(): Kept | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEPT_AS) ?? 'null') as Kept | null;
    const models = readModels(saved);
    return saved && models ? { at: Number(saved.at) || 0, models } : null;
  } catch {
    return null;
  }
}

// `refresh` looks again even if the list was read today.
export async function modelNames(refresh = false): Promise<string[]> {
  const known = kept();
  if (known && !refresh && Date.now() - known.at < FRESH_MS) return known.models;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), WAIT_MS);
  try {
    const response = await fetch(LIST, { signal: abort.signal });
    const models = response.ok ? readModels(await response.json()) : null;
    // Asked again tomorrow, whatever came back.
    const now: Kept = { at: Date.now(), models: models ?? known?.models ?? BUILT_IN_MODELS };
    localStorage.setItem(KEPT_AS, JSON.stringify(now));
    return now.models;
  } catch {
    return known?.models ?? BUILT_IN_MODELS;
  } finally {
    clearTimeout(timer);
  }
}
