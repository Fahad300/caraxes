// Sleep and weight out of Apple Health, by way of a Shortcut that copies them.
// An app put on with a free Apple ID through Sideloadly isn't let into Health,
// and neither is Expo Go, but Shortcuts is. Pure, tested in scripts/health.test.mjs.
import type { SleepLog } from './sleep';
import { WEIGHT_KG, toKg, type Unit } from './units';
import { localDateKey } from './dates';

// The headings of the text the Shortcut fills in, one list under each.
export const HEADINGS = {
  sleepStart: 'Sleep start',
  sleepEnd: 'Sleep end',
  sleepStage: 'Sleep stage',
  weightDate: 'Weight date',
  weight: 'Weight',
  weightUnit: 'Weight unit',
} as const;
type Part = keyof typeof HEADINGS;
const PARTS = Object.keys(HEADINGS) as Part[];

export const TEMPLATE = PARTS.map((p) => `${HEADINGS[p]}:\n`).join('\n');

export type Night = Pick<SleepLog, 'logged_on' | 'bed_time' | 'wake_time' | 'duration_minutes'>;
export interface WeighIn {
  logged_on: string;
  weight_kg: number;
}
export interface FromHealth {
  nights: Night[];
  weighIns: WeighIn[];
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// ISO 8601, or the way an iPhone in English writes a date: "24 Dec 2026 at
// 11:32 PM", "Dec 24, 2026 at 23:32". Not 03/04/2026, which could be two days.
export function readDate(text: string): Date | null {
  const t = text.replace(/[\u202f\u00a0]/g, ' ').trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) {
    // "+0500" is ISO too, but not every engine reads it.
    const at = new Date(t.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
    return Number.isNaN(at.getTime()) ? null : at;
  }
  const word = t.match(/[a-z]{3,}/gi)?.map((w) => MONTHS.indexOf(w.slice(0, 3).toLowerCase())).find((m) => m >= 0);
  const year = t.match(/\b(20\d{2})\b/);
  const day = t.replace(/\d{1,2}[:.]\d{2}/g, '').match(/\b(\d{1,2})\b/);
  const time = t.match(/(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([ap])?\.?m?/i);
  if (word === undefined || !year || !day || !time) return null;
  let hour = Number(time[1]);
  const half = time[3]?.toLowerCase();
  if (half) hour = (hour % 12) + (half === 'p' ? 12 : 0);
  const at = new Date(Number(year[1]), word, Number(day[1]), hour, Number(time[2]));
  return at.getDate() === Number(day[1]) && hour < 24 && Number(time[2]) < 60 ? at : null;
}

function readWeight(text: string, unitText: string): number | null {
  const number = Number(text.replace(',', '.').match(/\d+(\.\d+)?/)?.[0]);
  const unit = `${text} ${unitText}`.match(/\b(kg|kilograms?|lbs?|pounds?)\b/i)?.[1].toLowerCase();
  if (!unit || !Number.isFinite(number)) return null;
  const as: Unit = unit.startsWith('k') ? 'kg' : 'lb';
  const kg = toKg(Math.round(number * 10) / 10, as);
  return kg >= WEIGHT_KG[0] && kg <= WEIGHT_KG[1] ? kg : null;
}

function split(text: string): Record<Part, string[]> {
  const lists = Object.fromEntries(PARTS.map((p) => [p, [] as string[]])) as Record<Part, string[]>;
  const headings = new Map(PARTS.map((p) => [HEADINGS[p].toLowerCase(), p]));
  let part: Part | null = null;
  let found = false;
  for (const line of text.split(/\r?\n/)) {
    const [before, after = ''] = line.split(/:(.*)/s);
    const heading = headings.get(before.trim().toLowerCase());
    if (heading && line.includes(':')) {
      part = heading;
      found = true;
      if (after.trim()) lists[part].push(after.trim());
    } else if (part && line.trim()) lists[part].push(line.trim());
  }
  if (!found) throw new Error('What you copied isn’t from the Shortcut. Run it, then come back and try again.');
  return lists;
}

const HOUR = 3_600_000;
const APART = 2 * HOUR; // awake for longer than this starts another sleep
const SHORTEST = 3 * HOUR; // anything less is a nap, not your night
const LONGEST = 20 * HOUR;
const minute = (ms: number) => Math.round(ms / 60_000) * 60_000;

function nightsIn(parts: { from: number; to: number; stage: string }[]): Night[] {
  const nights = new Map<string, { from: number; to: number }>();
  const awake = /awake/i;
  const inBed = /in\s?bed/i;
  // A watch knows when you slept. A phone alone only knows when you were in bed.
  // Whichever there is for a stretch of sleep, the better one is used.
  const stretches: { from: number; to: number; stage: string }[][] = [];
  let end = -Infinity;
  for (const p of parts.filter((x) => !awake.test(x.stage)).sort((a, b) => a.from - b.from)) {
    if (p.from - end > APART) stretches.push([]);
    stretches[stretches.length - 1].push(p);
    end = Math.max(end, p.to);
  }
  for (const stretch of stretches) {
    const asleep = stretch.filter((p) => !inBed.test(p.stage));
    const used = asleep.length ? asleep : stretch;
    const from = minute(Math.min(...used.map((p) => p.from)));
    const to = minute(Math.max(...used.map((p) => p.to)));
    if (to - from < SHORTEST || to - from > LONGEST) continue;
    const day = localDateKey(new Date(to)); // a night belongs to the day you woke up
    const other = nights.get(day);
    if (!other || to - from > other.to - other.from) nights.set(day, { from, to });
  }
  return [...nights].map(([logged_on, n]) => ({
    logged_on,
    bed_time: new Date(n.from).toISOString(),
    wake_time: new Date(n.to).toISOString(),
    duration_minutes: (n.to - n.from) / 60_000,
  }));
}

const newestFirst = (a: { logged_on: string }, b: { logged_on: string }) => b.logged_on.localeCompare(a.logged_on);

// What the Shortcut copied, as nights and weigh-ins. Throws with something you
// can act on when it can't be read: a guess would end up in your averages.
export function readHealth(text: string, now = new Date()): FromHealth {
  const lists = split(text);
  const same = (a: Part, b: Part) => {
    if (lists[a].length !== lists[b].length) {
      throw new Error(`“${HEADINGS[a]}” has ${lists[a].length} ${lists[a].length === 1 ? 'line' : 'lines'} and “${HEADINGS[b]}” has ${lists[b].length}. Check those two in the Shortcut’s text.`);
    }
  };
  const date = (line: string, part: Part) => {
    const at = readDate(line);
    if (!at) throw new Error(`“${line}” under “${HEADINGS[part]}” isn’t a date the app can read. In the Shortcut, set its date format to ISO 8601, with the time.`);
    return at;
  };
  same('sleepStart', 'sleepEnd');
  same('sleepStart', 'sleepStage');
  same('weightDate', 'weight');

  const sleep = lists.sleepStart.map((line, i) => ({
    from: date(line, 'sleepStart').getTime(),
    to: date(lists.sleepEnd[i], 'sleepEnd').getTime(),
    stage: lists.sleepStage[i],
  }));

  // The first weigh-in of a day is the morning one.
  const first = new Map<string, { at: number; kg: number }>();
  lists.weightDate.forEach((line, i) => {
    const at = date(line, 'weightDate');
    const kg = readWeight(lists.weight[i], lists.weightUnit[i] ?? lists.weightUnit[0] ?? '');
    if (kg === null) throw new Error(`“${lists.weight[i]}” under “${HEADINGS.weight}” isn’t a weight in kg or lb. Check that “${HEADINGS.weightUnit}” is filled in too.`);
    const day = localDateKey(at);
    const known = first.get(day);
    if (!known || at.getTime() < known.at) first.set(day, { at: at.getTime(), kg });
  });

  return {
    nights: nightsIn(sleep.filter((s) => s.to > s.from && s.to <= now.getTime() + HOUR)).sort(newestFirst),
    weighIns: [...first].filter(([, w]) => w.at <= now.getTime() + HOUR).map(([logged_on, w]) => ({ logged_on, weight_kg: w.kg })).sort(newestFirst),
  };
}

// Only days that have nothing yet. What you logged yourself always stays.
export function missingFrom(found: FromHealth, sleepDays: Iterable<string>, weightDays: Iterable<string>): FromHealth {
  const slept = new Set(sleepDays);
  const weighed = new Set(weightDays);
  return {
    nights: found.nights.filter((n) => !slept.has(n.logged_on)),
    weighIns: found.weighIns.filter((w) => !weighed.has(w.logged_on)),
  };
}
