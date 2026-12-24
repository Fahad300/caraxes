// Your journey: how you looked and measured on a day, from the first photo to
// now. Pure rules, tested in scripts/journey.test.mjs.
//
// A day's weight is never copied here. It lives in the weight log, so the
// journey, the weight chart and your goal always agree.
import { rangeText, type Unit } from './units';

export const MAX_PHOTOS = 4;
export const WAIST_CM = [40, 200] as const;

export interface JourneyRow {
  id: string;
  day: string; // YYYY-MM-DD
  waist_cm: number | null;
  note: string | null;
  photos: string[]; // file names, the first one is the cover
  // The weigh-in this entry added to the weight log. Null when the day
  // already had one, which then isn't this entry's to move or remove.
  weight_id: string | null;
}

export interface JourneyEntry extends JourneyRow {
  kg: number | null;
}

export interface WeighIn {
  id: string;
  logged_on: string;
  weight_kg: number;
}

// Newest first, each with the weight logged that day.
export function withWeights(rows: readonly JourneyRow[], weights: readonly { dateKey: string; kg: number }[]): JourneyEntry[] {
  const kgOn = new Map(weights.map((w) => [w.dateKey, w.kg]));
  return rows
    .map((r) => ({ ...r, kg: kgOn.get(r.day) ?? null }))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

// ------------------------------------------------------------- the weight log
export interface WeightChange {
  remove: string | null; // weigh-in to take out
  set: { day: string; kg: number } | null; // weigh-in to write
  owned: string | null | 'new'; // what the entry's weight_id becomes
}

// What saving an entry does to the weight log. A weigh-in the entry added
// follows it to a new date, or goes when its weight is cleared. One that was
// already in the log can be corrected from here, but never removed.
export function weightChange(
  before: Pick<JourneyRow, 'day' | 'weight_id'> | null,
  after: { day: string; kg: number | null },
  weights: readonly WeighIn[]
): WeightChange {
  const own = weights.find((w) => w.id === before?.weight_id && w.logged_on === before?.day) ?? null;
  const leaving = own !== null && (after.day !== own.logged_on || after.kg === null);
  const remove = leaving ? own.id : null;
  if (after.kg === null) return { remove, set: null, owned: null };

  const there = weights.find((w) => w.logged_on === after.day) ?? null;
  return {
    remove,
    set: there?.weight_kg === after.kg ? null : { day: after.day, kg: after.kg },
    owned: there === null ? 'new' : there.id === own?.id ? there.id : null,
  };
}

// ------------------------------------------------------------------- the form
export interface JourneyDraft {
  id: string | null;
  day: string; // '' when it isn't a real date
  kg: number | null;
  waistCm: number | null;
  note: string;
  photoCount: number;
}

export function journeyProblem(
  draft: JourneyDraft,
  typed: { weight: string; waist: string },
  entries: readonly Pick<JourneyRow, 'id' | 'day'>[],
  today: string,
  weightLimits: readonly [number, number],
  unit: Unit = 'kg'
): string | null {
  if (!draft.day) return 'Enter the date this was.';
  if (draft.day > today) return 'The date can’t be in the future.';
  if (draft.day < '1950-01-01') return 'Check the year.';
  if (entries.some((e) => e.day === draft.day && e.id !== draft.id)) {
    return 'You already have an entry for this day. Open that one to add to it.';
  }
  const within = (n: number | null, [min, max]: readonly [number, number]) => n !== null && n >= min && n <= max;
  if (typed.weight.trim() && !within(draft.kg, weightLimits)) {
    return `Weight should be ${rangeText(weightLimits, unit)}.`;
  }
  if (typed.waist.trim() && !within(draft.waistCm, WAIST_CM)) {
    return `Waist should be between ${WAIST_CM[0]} and ${WAIST_CM[1]} cm.`;
  }
  if (draft.photoCount === 0 && draft.kg === null && draft.waistCm === null && !draft.note.trim()) {
    return 'Add a photo, a measurement or a note first.';
  }
  return null;
}

// The day a photo was taken, from what the camera wrote in it ("2026:01:15
// 09:30:00"). Screenshots and photos sent through chat apps often lack it.
export function photoDay(exif: Record<string, unknown> | null | undefined): string | null {
  const raw = exif?.DateTimeOriginal ?? exif?.DateTimeDigitized;
  const match = typeof raw === 'string' ? /^(\d{4})[:-](\d{2})[:-](\d{2})/.exec(raw) : null;
  if (!match || match[1] === '0000') return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

// ------------------------------------------------------------- looking back
export const signed = (n: number, unit: string) => {
  const text = Math.abs(n).toFixed(1);
  if (text === '0.0') return 'No change';
  // A no-break space, so a number never loses its unit to the next line.
  return `${n < 0 ? '−' : '+'}${text}\u00a0${unit}`;
};

// "3 weeks", "11 months", "1 year 2 months".
export function timeSpan(days: number): string {
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (days < 14) return count(days, 'day');
  if (days < 61) return count(Math.round(days / 7), 'week');
  const months = Math.round(days / 30.44);
  if (months < 12) return count(months, 'month');
  const rest = months % 12;
  return count(Math.floor(months / 12), 'year') + (rest ? ` ${count(rest, 'month')}` : '');
}

// The first photo beside the latest one, until you pick others.
export function defaultPair(entries: readonly JourneyEntry[]): { before: JourneyEntry; after: JourneyEntry } | null {
  const pictured = entries.filter((e) => e.photos.length > 0);
  if (pictured.length < 2) return null;
  return { before: pictured[pictured.length - 1], after: pictured[0] };
}
