// The app's actual data store: tables held in memory and mirrored, row by row,
// to a SQLite database on this device (disk.ts). Everything lives only here;
// client.ts is the query layer built on top.
//
// Three promises: a change that couldn't be written is tried again until it is
// (and the app says so meanwhile), data that can't be read is kept and the last
// good copy takes its place, and every upgrade starts with a copy.
import * as disk from './disk';
import { TABLE_NAMES, freshTables, type Row, type Tables } from './schema';
import { LATEST, upgrade } from './upgrades';

export { LOCAL_USER_ID, uuid, type Row } from './schema';

export const tables: Tables = {};

function adopt(next: Tables) {
  for (const name of TABLE_NAMES) {
    tables[name] = next[name];
    versions[name] = (versions[name] ?? 0) + 1;
  }
  allDaysChanged();
}

// ------------------------------------------------------------ what changed
// Goes up with every change to a table, so readers can skip work.
const versions: Record<string, number> = {};
export const versionOf = (...names: string[]) => names.map((n) => versions[n] ?? 0).join('.');

// The days whose totals need adding up again (see totals.ts); null is all.
let days: Set<string> | null = null;
const allDaysChanged = () => {
  days = null;
};
export function takeChangedDays(): Set<string> | null {
  const taken = days;
  days = new Set();
  return taken;
}

let dirty = new Map<string, Set<string>>();

// Every write has to report the rows it added, changed or removed here, or
// they are gone at the next start.
export function changed(table: string, rows: Iterable<Row>) {
  let ids = dirty.get(table);
  if (!ids) dirty.set(table, (ids = new Set()));
  let any = false;
  for (const row of rows) {
    any = true;
    ids.add(row.id);
    if (row.logged_on) days?.add(row.logged_on);
    if (row.taken_on) days?.add(row.taken_on);
  }
  if (!any) return;
  versions[table] = (versions[table] ?? 0) + 1;
  save();
}

// For the few functions that write all over the place: runs them, then reports
// what is different.
export function tracked<T>(names: readonly string[], work: () => T): T {
  const read = () => names.map((n) => new Map(tables[n].map((r) => [r.id as string, JSON.stringify(r)])));
  const before = read();
  try {
    return work();
  } finally {
    const after = read();
    names.forEach((name, i) => {
      const touched = [...new Set([...before[i].keys(), ...after[i].keys()])].filter((id) => before[i].get(id) !== after[i].get(id));
      const rows = new Map(tables[name].map((r) => [r.id, r]));
      changed(name, touched.map((id) => rows.get(id) ?? JSON.parse(before[i].get(id) as string)));
    });
  }
}

// ------------------------------------------------------------------ saving
export type SaveState = 'saved' | 'failing';
let state: SaveState = 'saved';
const listeners = new Set<() => void>();
export const saveState = () => state;
export function onSaveState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function setState(next: SaveState) {
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
}

const RETRY_MS = [1000, 2000, 5000, 15_000, 30_000, 60_000];
let failures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let writing: Promise<void> | null = null;

function save(delay = 0) {
  // While it fails, the retry that is waiting takes the new changes along.
  if (timer && (delay || failures)) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, delay);
}

function takeDirty(): disk.Change[] {
  const changes: disk.Change[] = [];
  for (const [table, ids] of dirty) {
    const rows = ids.size > 20 ? new Map(tables[table].map((r) => [r.id, r])) : null;
    for (const id of ids) changes.push({ table, id, row: (rows ? rows.get(id) : tables[table].find((r) => r.id === id)) ?? null });
  }
  dirty = new Map();
  return changes;
}

// Writes what is waiting. Resolves either way; saveState says how it went.
export async function flush(): Promise<void> {
  while (writing) await writing;
  if (timer) clearTimeout(timer);
  timer = null;
  const changes = takeDirty();
  if (!changes.length) return;
  writing = disk
    .writeChanges(changes)
    .then(() => {
      failures = 0;
      setState('saved');
    })
    .catch(() => {
      for (const { table, id } of changes) dirty.set(table, (dirty.get(table) ?? new Set()).add(id));
      setState('failing');
      save(RETRY_MS[Math.min(failures, RETRY_MS.length - 1)]);
      failures += 1;
    })
    .finally(() => {
      writing = null;
    });
  await writing;
}

// ----------------------------------------------------------------- opening
export type Damage = 'damaged' | 'newer' | 'unreadable';

export class StoreError extends Error {
  readonly damage: Damage;
  readonly copy: disk.Copy | null; // what could be opened instead

  constructor(damage: Damage, copy: disk.Copy | null, detail: string) {
    super(detail);
    this.damage = damage;
    this.copy = copy;
  }
}

// What the person should know after opening: damaged data was replaced.
export interface Recovery {
  from: string | null; // when the copy was made
  lost: number; // rows that were in no copy
}
let recovery: Recovery | null = null;
export const takeRecovery = () => {
  const found = recovery;
  recovery = null;
  return found;
};

const CORRUPT = /malformed|not a database|corrupt/i;
const DAY_MS = 20 * 60 * 60_000;

const parseTables = (json: string): Partial<Tables> => {
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.profiles)) throw new Error('Not a full record');
  return parsed;
};

const latestCopy = async () => (await disk.listCopies().catch(() => []))[0] ?? null;

async function tablesFromCopy(copy: disk.Copy): Promise<Tables> {
  const data = await disk.readCopy(copy.id);
  if (!data) throw new Error('The copy is gone');
  return upgrade(parseTables(data), copy.version);
}

async function openStore(): Promise<void> {
  let found: disk.Loaded;
  try {
    found = await disk.load();
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    const copy = await latestCopy();
    // A busy or full phone isn't damage: nothing is replaced unless you ask.
    if (!CORRUPT.test(detail) || !copy) throw new StoreError(CORRUPT.test(detail) ? 'damaged' : 'unreadable', copy, detail);
    await openCopy(copy, true);
    return;
  }
  if (found.version > LATEST) throw new StoreError('newer', null, `Saved by version ${found.version}`);

  if (found.version === 0 && found.legacy === null) {
    const fresh = freshTables();
    await disk.writeAll(fresh, LATEST);
    adopt(fresh);
    return;
  }

  if (found.legacy !== null) {
    let saved: Partial<Tables>;
    try {
      saved = parseTables(found.legacy);
    } catch (e) {
      const copy = await latestCopy();
      if (!copy) throw new StoreError('damaged', null, e instanceof Error ? e.message : String(e));
      await disk.saveCopy('damaged', 0, found.legacy);
      await openCopy(copy);
      return;
    }
    await disk.saveCopy('upgrade', 0, found.legacy);
    const next = upgrade(saved, 0);
    await disk.writeAll(next, LATEST);
    adopt(next);
    return;
  }

  if (found.damaged.length) await mend(found);
  if (found.version < LATEST) {
    await disk.saveCopy('upgrade', found.version, JSON.stringify(found.tables));
    found.tables = upgrade(found.tables, found.version);
    await disk.writeAll(found.tables, LATEST);
  } else if (found.damaged.length) {
    await disk.writeAll(found.tables, LATEST);
  }
  // An empty profile table can't be used; everything else can be.
  if (!found.tables.profiles.length) found.tables.profiles = freshTables().profiles;
  adopt(found.tables);
}

// Damaged rows are set aside and filled in from the newest copy that has them.
async function mend(found: disk.Loaded) {
  await disk.saveCopy('damaged', found.version, JSON.stringify(found.damaged));
  const copy = await latestCopy();
  const good = copy ? await tablesFromCopy(copy).catch(() => null) : null;
  let lost = 0;
  for (const { table, id } of found.damaged) {
    const row = good?.[table].find((r) => r.id === id);
    if (row) found.tables[table].push(row);
    else lost += 1;
  }
  recovery = { from: copy?.madeAt ?? null, lost };
}

async function openCopy(copy: disk.Copy, fileDamaged = false) {
  const next = await tablesFromCopy(copy);
  if (fileDamaged) await disk.setMainAside();
  await disk.writeAll(next, LATEST);
  recovery = { from: copy.madeAt, lost: 0 };
  adopt(next);
}

let hydrated = false;
let hydrating: Promise<void> | null = null;

// Rejects with a StoreError when the data can't be opened. Calling it again
// tries again.
export function hydrateStore(): Promise<void> {
  if (hydrated) return Promise.resolve();
  hydrating ??= openStore()
    .then(() => {
      hydrated = true;
      void dailyCopy();
    })
    .catch((e) => {
      throw e instanceof StoreError ? e : new StoreError('unreadable', null, e instanceof Error ? e.message : String(e));
    })
    .finally(() => {
      hydrating = null;
    });
  return hydrating;
}

// The person chose the copy over data that wouldn't open.
export async function openLatestCopy(damage: Damage) {
  const copy = await latestCopy();
  if (!copy) throw new Error('There is no copy to open.');
  await openCopy(copy, damage !== 'newer');
  hydrated = true;
}

// Once a day, so damage never costs more than a day.
export async function dailyCopy() {
  try {
    const last = (await disk.listCopies()).find((c) => c.kind === 'daily');
    if (last && Date.now() - Date.parse(last.madeAt) < DAY_MS) return;
    await disk.saveCopy('daily', LATEST, JSON.stringify(tables));
  } catch {
    // Tried again when the app is next opened.
  }
}

// ------------------------------------------------------- the whole at once
export const exportTables = () => ({ version: LATEST, tables: JSON.parse(JSON.stringify(tables)) as Tables });

// Swaps in imported data. What was here is copied first, and stays in use if
// anything goes wrong.
export async function replaceAll(saved: Partial<Tables>, version: number) {
  if (version > LATEST) throw new Error('This backup was made by a newer version of Caraxes. Update the app first.');
  const next = upgrade(parseTables(JSON.stringify(saved)), version);
  if (hydrated) await disk.saveCopy('import', LATEST, JSON.stringify(tables));
  await flush();
  await disk.writeAll(next, LATEST);
  // Only now: if that failed, what was still waiting has to be saved after all.
  dirty = new Map();
  adopt(next);
  hydrated = true;
}

// Starts empty when the saved data can't be opened, keeping what is there.
export async function startEmpty(damage: Damage) {
  if (damage !== 'newer') await disk.setMainAside();
  const fresh = freshTables();
  await disk.writeAll(fresh, LATEST);
  adopt(fresh);
  hydrated = true;
}

// Erases everything, the copies included, and writes the blank state at once,
// so a restart right after doesn't bring the old data back.
export async function resetStore() {
  if (timer) clearTimeout(timer);
  timer = null;
  while (writing) await writing;
  const fresh = freshTables();
  await disk.writeAll(fresh, LATEST, true);
  dirty = new Map();
  failures = 0;
  setState('saved');
  await disk.forgetCopies();
  const { forgetAside } = await import('./setAside');
  forgetAside();
  adopt(fresh);
}
