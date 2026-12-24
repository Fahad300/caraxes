// The SQLite side of the store: one table per kind of row, each row kept as
// JSON next to its id. Only store.ts uses it.
//
// openDatabaseSync only works once expo-sqlite's web worker has loaded, which
// is too late for a module-scope call, so databases are opened asynchronously.
import * as SQLite from 'expo-sqlite';

import { TABLE_NAMES, type Row, type Tables } from './schema';

const MAIN = 'caraxes.db';
// In a file of its own, so damage to one leaves the other alone.
const COPIES = 'caraxes-copies.db';
const BATCH = 100;

type Db = SQLite.SQLiteDatabase;
const open: Record<string, Promise<Db> | undefined> = {};

function connect(name: string, setup: string): Promise<Db> {
  // A failed opening isn't remembered, so it can be tried again.
  open[name] ??= SQLite.openDatabaseAsync(name)
    .then(async (db) => {
      await db.execAsync(setup);
      return db;
    })
    .catch((e) => {
      open[name] = undefined;
      throw e;
    });
  return open[name];
}

const mainDb = () =>
  connect(
    MAIN,
    ['CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)']
      .concat(TABLE_NAMES.map((t) => `CREATE TABLE IF NOT EXISTS "${t}" (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL)`))
      .join(';')
  );
const copiesDb = () =>
  connect(
    COPIES,
    'CREATE TABLE IF NOT EXISTS copies (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, made_at TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL)'
  );

// SQLite runs one transaction per connection, so writes wait for each other.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => {});
  return next;
}

export interface Loaded {
  version: number;
  legacy: string | null; // the one JSON record of earlier versions
  tables: Tables;
  damaged: { table: string; id: string; data: string }[]; // rows that can't be read
}

export async function load(): Promise<Loaded> {
  const db = await mainDb();
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version === 0) {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', ['tables']);
    return { version, legacy: row?.value ?? null, tables: {}, damaged: [] };
  }
  const tables: Tables = {};
  const damaged: Loaded['damaged'] = [];
  for (const table of TABLE_NAMES) {
    tables[table] = [];
    for (const { id, data } of await db.getAllAsync<{ id: string; data: string }>(`SELECT id, data FROM "${table}" ORDER BY rowid`)) {
      const row = readRow(data);
      if (row) tables[table].push(row);
      else damaged.push({ table, id, data });
    }
  }
  return { version, legacy: null, tables, damaged };
}

function readRow(data: string): Row | null {
  try {
    const row = JSON.parse(data);
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
  } catch {
    return null;
  }
}

export interface Change {
  table: string;
  id: string;
  row: Row | null; // null when it was deleted
}

const UPSERT = 'ON CONFLICT(id) DO UPDATE SET data = excluded.data';

async function insertRows(db: Db, table: string, rows: Row[]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    await db.runAsync(
      `INSERT INTO "${table}" (id, data) VALUES ${batch.map(() => '(?, ?)').join(', ')} ${UPSERT}`,
      batch.flatMap((r) => [r.id, JSON.stringify(r)])
    );
  }
}

// All of it or none of it.
export const writeChanges = (changes: Change[]) =>
  inTurn(async () => {
    const db = await mainDb();
    await db.withTransactionAsync(async () => {
      const byTable = new Map<string, Row[]>();
      for (const { table, id, row } of changes) {
        if (!row) await db.runAsync(`DELETE FROM "${table}" WHERE id = ?`, [id]);
        else byTable.set(table, [...(byTable.get(table) ?? []), row]);
      }
      for (const [table, rows] of byTable) await insertRows(db, table, rows);
    });
  });

// Replaces everything, as after an upgrade or an import. `forget` also removes
// the record earlier versions kept.
export const writeAll = (tables: Tables, version: number, forget = false) =>
  inTurn(async () => {
    const db = await mainDb();
    await db.withTransactionAsync(async () => {
      for (const table of TABLE_NAMES) {
        await db.runAsync(`DELETE FROM "${table}"`);
        await insertRows(db, table, tables[table]);
      }
      if (forget) await db.runAsync('DELETE FROM kv');
      await db.execAsync(`PRAGMA user_version = ${version}`);
    });
  });

// ------------------------------------------------------------------ copies
export type CopyKind = 'daily' | 'upgrade' | 'import' | 'damaged';
const KEEP: Record<CopyKind, number> = { daily: 3, upgrade: 3, import: 1, damaged: 2 };

export interface Copy {
  id: number;
  kind: CopyKind;
  madeAt: string;
  version: number;
}

export async function saveCopy(kind: CopyKind, version: number, data: string) {
  const db = await copiesDb();
  await db.runAsync('INSERT INTO copies (kind, made_at, version, data) VALUES (?, ?, ?, ?)', [
    kind,
    new Date().toISOString(),
    version,
    data,
  ]);
  await db.runAsync('DELETE FROM copies WHERE kind = ? AND id NOT IN (SELECT id FROM copies WHERE kind = ? ORDER BY id DESC LIMIT ?)', [
    kind,
    kind,
    KEEP[kind],
  ]);
}

// Newest first. Damaged data is kept for rescue, never offered as a copy.
export async function listCopies(): Promise<Copy[]> {
  const db = await copiesDb();
  const rows = await db.getAllAsync<{ id: number; kind: CopyKind; made_at: string; version: number }>(
    "SELECT id, kind, made_at, version FROM copies WHERE kind != 'damaged' ORDER BY id DESC"
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, madeAt: r.made_at, version: r.version }));
}

export async function readCopy(id: number): Promise<string | null> {
  const db = await copiesDb();
  return (await db.getFirstAsync<{ data: string }>('SELECT data FROM copies WHERE id = ?', [id]))?.data ?? null;
}

export async function forgetCopies() {
  const db = await copiesDb();
  await db.runAsync('DELETE FROM copies');
  await db.execAsync('VACUUM');
}

// Moves a file SQLite can't read out of the way, still on the phone, so a new
// one can take its place.
export async function setMainAside() {
  const db = await open[MAIN]?.catch(() => null);
  open[MAIN] = undefined;
  await db?.closeAsync().catch(() => {});
  const { setAside } = await import('./setAside');
  await setAside(MAIN);
}
