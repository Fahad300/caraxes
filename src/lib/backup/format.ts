// The backup file: one line of JSON for each thing in it, so a file with
// hundreds of photos is written and read piece by piece instead of all at once.
// Pure, tested in scripts/backup.test.mjs.
//
//   {"caraxes":1,"version":4,"madeAt":"..."}
//   {"table":"set_logs","row":{...}}
//   {"photo":"abc.jpg","jpeg":"<base64>"}
//   {"end":{"rows":1234,"photos":12}}
import { TABLE_NAMES, type Row, type Tables } from '../local/schema';

export const FORMAT = 1;

export class BackupError extends Error {}

export interface Header {
  version: number; // of the data, see local/upgrades.ts
  madeAt: string;
}

const line = (value: object) => `${JSON.stringify(value)}\n`;

export const headerLine = ({ version, madeAt }: Header) => line({ caraxes: FORMAT, version, madeAt });
export const photoLine = (name: string, jpeg: string) => line({ photo: name, jpeg });
export const endLine = (rows: number, photos: number) => line({ end: { rows, photos } });
export function* rowLines(tables: Tables): Generator<string> {
  for (const table of TABLE_NAMES) for (const row of tables[table]) yield line({ table, row });
}

// Every photo the data points at.
export const photosIn = (tables: Partial<Tables>): string[] => [
  ...new Set(
    [...(tables.profiles ?? []).map((p) => p.photo), ...(tables.journey_entries ?? []).flatMap((j) => j.photos ?? [])].filter(isPhotoName)
  ),
];

// Names go into file paths, so nothing but a plain file name is let through.
export const isPhotoName = (name: unknown): name is string => typeof name === 'string' && /^[A-Za-z0-9_-]+\.jpg$/.test(name);

export interface Contents extends Header {
  tables: Partial<Tables>;
  rows: number;
  photos: number;
}

// Takes the file in chunks of text. Photos are handed on as they come, and
// nothing counts until finish() has seen the end of the file.
export function reader(onPhoto: (name: string, jpeg: string) => Promise<void> | void) {
  const known = new Set<string>(TABLE_NAMES);
  const tables: Partial<Tables> = {};
  for (const name of TABLE_NAMES) tables[name] = [];
  let header: Header | null = null;
  let ended: { rows: number; photos: number } | null = null;
  let rows = 0;
  let photos = 0;
  let rest: string[] = [];

  async function take(text: string) {
    if (!text.trim()) return;
    let value: any;
    try {
      value = JSON.parse(text);
    } catch {
      throw new BackupError(header ? 'This backup is damaged, so nothing was changed.' : 'This isn’t a Caraxes backup.');
    }
    if (!header) {
      if (typeof value?.caraxes !== 'number' || !Number.isInteger(value.version)) throw new BackupError('This isn’t a Caraxes backup.');
      if (value.caraxes > FORMAT) throw new BackupError('This backup was made by a newer version of Caraxes. Update the app first.');
      header = { version: value.version, madeAt: String(value.madeAt ?? '') };
    } else if (value?.row && known.has(value.table)) {
      rows += 1;
      (tables[value.table] as Row[]).push(value.row);
    } else if (typeof value?.jpeg === 'string' && isPhotoName(value.photo)) {
      photos += 1;
      await onPhoto(value.photo, value.jpeg);
    } else if (value?.end) {
      ended = value.end;
    }
  }

  return {
    async push(chunk: string) {
      let from = 0;
      for (let at = chunk.indexOf('\n'); at >= 0; at = chunk.indexOf('\n', from)) {
        const whole = rest.join('') + chunk.slice(from, at);
        rest = [];
        from = at + 1;
        await take(whole);
      }
      if (from < chunk.length) rest.push(chunk.slice(from));
    },
    async finish(): Promise<Contents> {
      await take(rest.join(''));
      if (!header) throw new BackupError('This isn’t a Caraxes backup.');
      if (!ended || ended.rows !== rows || ended.photos !== photos || !tables.profiles?.length) {
        throw new BackupError('This backup is incomplete, so nothing was changed. Copy the file again and retry.');
      }
      return { ...(header as Header), tables, rows, photos };
    },
  };
}
