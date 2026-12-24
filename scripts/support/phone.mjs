// A pretend phone for the storage tests: real SQLite files in a temporary
// folder, and an app that can be closed and opened again at any moment.
import { mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const phone = (globalThis.__phone = {
  folder: '',
  full: false, // every write fails while this is on
  photos: new Map(),
  shared: null, // the last file handed to the share sheet
  picked: null, // the file the picker gives back
});

class Db {
  constructor(name) {
    this.file = new DatabaseSync(join(phone.folder, name));
  }
  write(sql) {
    if (phone.full && /^\s*(INSERT|DELETE|UPDATE)/i.test(sql)) throw new Error('database or disk is full');
  }
  async execAsync(sql) {
    this.write(sql);
    this.file.exec(sql);
  }
  async runAsync(sql, params = []) {
    this.write(sql);
    return this.file.prepare(sql).run(...params);
  }
  async getFirstAsync(sql, params = []) {
    return this.file.prepare(sql).get(...params) ?? null;
  }
  async getAllAsync(sql, params = []) {
    return this.file.prepare(sql).all(...params);
  }
  async withTransactionAsync(work) {
    this.file.exec('BEGIN');
    try {
      await work();
      this.file.exec('COMMIT');
    } catch (e) {
      this.file.exec('ROLLBACK');
      throw e;
    }
  }
  async closeAsync() {
    this.file.close();
  }
}
phone.openDatabaseAsync = async (name) => new Db(name);
phone.setAside = async (name) => renameSync(join(phone.folder, name), join(phone.folder, `damaged-${Date.now()}-${name}`));
phone.forgetAside = () => {
  for (const f of readdirSync(phone.folder)) if (f.startsWith('damaged-')) rmSync(join(phone.folder, f));
};

// What only exists on a real phone.
const STUBS = {
  'expo-sqlite': 'export const openDatabaseAsync = (name) => __phone.openDatabaseAsync(name);',
  './setAside': 'export const setAside = (n) => __phone.setAside(n); export const forgetAside = () => __phone.forgetAside();',
  './auth': 'export const useAuth = () => ({});',
  'expo-constants': 'export default { expoConfig: { version: "1.0.0" } };',
  'react-native': 'export const Platform = { OS: "ios", Version: "27" };',
  './files': `
    export const shareFile = async (name, pieces) => { let text = ""; for await (const p of pieces) text += p; __phone.shared = text; };
    export const pickFile = async () => __phone.picked === null ? null : { read: async (onText) => {
      for (let i = 0; i < __phone.picked.length; i += 1000) await onText(__phone.picked.slice(i, i + 1000));
    } };
    export const readPhoto = async (name) => __phone.photos.get(name) ?? null;`,
  '../photoFiles': `
    export const storePhoto = async (name, jpeg) => { __phone.photos.set(name, jpeg); };
    export const removePhotos = (names) => { for (const n of names) __phone.photos.delete(n); };`,
};

// Everything the app loads carries the number of the run it belongs to, so a
// new run starts with nothing in memory, as after a force-quit.
registerHooks({
  resolve(specifier, context, next) {
    if (STUBS[specifier] && context.parentURL?.includes('/src/')) {
      return { url: `stub:${specifier}`, format: 'module', shortCircuit: true };
    }
    const found = next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context);
    const run = /[?&]run=(\d+)/.exec(context.parentURL ?? '')?.[1];
    return run && found.url.includes('/src/') && !found.url.includes('run=') ? { ...found, url: `${found.url}?run=${run}` } : found;
  },
  load(url, context, next) {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice(5)], shortCircuit: true };
    if (/\.json(\?|$)/.test(url) && url.includes('/src/')) {
      const { source } = next(url, { ...context, format: 'json', importAttributes: { type: 'json' } });
      return { format: 'module', source: `export default ${source}`, shortCircuit: true };
    }
    return next(url, context);
  },
});

let run = 0;
export function newPhone() {
  phone.folder = mkdtempSync(join(tmpdir(), 'caraxes-'));
  Object.assign(phone, { full: false, shared: null, picked: null });
  phone.photos.clear();
  return phone;
}

// Starts the app and returns a way to load any of its files in this run.
export function startApp() {
  run += 1;
  const id = run;
  return (path) => import(new URL(`../../src/lib/${path}.ts?run=${id}`, import.meta.url).href);
}

export const sql = (name = 'caraxes.db') => new DatabaseSync(join(phone.folder, name));
export const files = () => readdirSync(phone.folder);
export const fileAt = (name) => join(phone.folder, name);
