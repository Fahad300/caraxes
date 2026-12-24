// The short list you go through before bed. Pure functions, tested in
// scripts/bedtime.test.mjs.

export interface BedtimeItem {
  id: string;
  title: string;
  opens: 'flame' | null; // The Flame's report on the day
  supplement_id: string | null; // ticked on your supplement list, not here
  weekdays: number[] | null; // 1 = Monday ... 7 = Sunday; null = every day
  sort_order: number;
}

export interface BedtimeLog {
  item_id: string;
  day: string; // YYYY-MM-DD
}

export interface Supplement {
  id: string;
  name: string;
  remind_after: string | null; // the meal it is taken after
}

export interface SupplementLog {
  supplement_id: string;
  taken_on: string;
}

export const VITAMIN_ID = 'bedtime-vitamin';

// Where everyone starts. Fixed ids, so the list is the same until it is edited.
export const DEFAULT_BEDTIME: BedtimeItem[] = (
  [
    ['bedtime-flame', 'The Flame’s report', 'flame'],
    [VITAMIN_ID, 'Vitamin', null],
    ['bedtime-hairmax', 'HairMax', null],
    ['bedtime-face-cream', 'Face cream', null],
  ] as const
).map(([id, title, opens], i) => ({ id, title, opens, supplement_id: null, weekdays: null, sort_order: i + 1 }));

// Ties the starting list to the supplements you already track, so nothing is
// ticked twice. Run once: when the list first appears, or after setup.
export function linkSupplements(
  items: Pick<BedtimeItem, 'id' | 'supplement_id'>[],
  supplements: { id: string; name: string; is_active?: boolean; remind_after?: string | null }[]
) {
  const find = (name: RegExp) => supplements.find((s) => s.is_active !== false && name.test(s.name));
  const vitamin = items.find((i) => i.id === VITAMIN_ID);
  if (vitamin && !vitamin.supplement_id) vitamin.supplement_id = find(/vitamin|\bd3\b/i)?.id ?? null;
  const fishOil = find(/fish ?oil|omega/i);
  if (fishOil) fishOil.remind_after ??= 'dinner';
}

export const bedtimeItemsOn = (items: BedtimeItem[], weekday: number) =>
  items.filter((i) => !i.weekdays || i.weekdays.includes(weekday)).sort((a, b) => a.sort_order - b.sort_order);

export interface Ticks {
  logs: BedtimeLog[];
  supplements: Supplement[]; // the ones on your list now
  taken: SupplementLog[];
}

// The supplement behind an item, unless it has left your list since.
export const supplementOf = <T extends { id: string }>(item: BedtimeItem, supplements: T[]): T | undefined =>
  supplements.find((s) => s.id === item.supplement_id);

export const isTicked = (item: BedtimeItem, day: string, { logs, supplements, taken }: Ticks): boolean =>
  supplementOf(item, supplements)
    ? taken.some((t) => t.supplement_id === item.supplement_id && t.taken_on === day)
    : logs.some((l) => l.item_id === item.id && l.day === day);

// "Normega 1000 (Fish oil)" is "Fish oil"; "Zinc (15 mg)" stays as it is.
export const shortName = (name: string) => /\((\D[^)]*)\)\s*$/.exec(name)?.[1] ?? name;

// "Vitamin, HairMax and face cream".
export const listText = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
