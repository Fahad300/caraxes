import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { exportTables, flush, replaceAll } from '../local/store';
import { removePhotos, storePhoto } from '../photoFiles';
import { queryClient } from '../queryClient';
import { localDateKey } from '../week';
import { pickFile, readPhoto, shareFile } from './files';
import { endLine, headerLine, photoLine, photosIn, reader, rowLines } from './format';

const LAST_KEY = 'caraxes:last-backup';

export function lastBackup(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

// Everything you logged and every photo, as one file. The Flame's key stays out:
// the file may end up in a mail or a shared folder.
export async function exportBackup() {
  await flush();
  const { version, tables } = exportTables();
  const madeAt = new Date();
  async function* pieces() {
    yield headerLine({ version, madeAt: madeAt.toISOString() });
    let rows = 0;
    for (const line of rowLines(tables)) {
      rows += 1;
      yield line;
    }
    let photos = 0;
    for (const name of photosIn(tables)) {
      const jpeg = await readPhoto(name);
      if (!jpeg) continue; // the file is gone from the phone; the entry isn't
      photos += 1;
      yield photoLine(name, jpeg);
    }
    yield endLine(rows, photos);
  }
  await shareFile(`Caraxes ${localDateKey(madeAt)}.caraxes`, pieces());
  try {
    localStorage.setItem(LAST_KEY, madeAt.toISOString());
  } catch {
    // Only the date shown on the screen.
  }
}

export interface Restored {
  madeAt: string;
  rows: number;
  photos: number;
}

// Puts a backup in place of what is here. Null when no file was chosen. Until
// the whole file has been read and checked, nothing changes.
export async function importBackup(): Promise<Restored | null> {
  const file = await pickFile();
  if (!file) return null;
  const before = new Set(photosIn(exportTables().tables));
  const added: string[] = [];
  const input = reader(async (name, jpeg) => {
    // A photo that is already here is the same one: names are never reused.
    if (before.has(name) && (await readPhoto(name))) return;
    added.push(name);
    await storePhoto(name, jpeg);
  });
  try {
    await file.read((text) => input.push(text));
    const found = await input.finish();
    await replaceAll(found.tables, found.version);
    const now = new Set(photosIn(found.tables));
    removePhotos([...before].filter((name) => !now.has(name)));
    await queryClient.invalidateQueries();
    return { madeAt: found.madeAt, rows: found.rows, photos: found.photos };
  } catch (e) {
    removePhotos(added);
    throw e;
  }
}

// The list of what went wrong, as plain text to send to whoever helps you.
export async function exportErrors() {
  const { tables } = exportTables();
  async function* lines() {
    yield `Caraxes ${Constants.expoConfig?.version ?? ''}, ${Platform.OS} ${Platform.Version}\n`;
    for (const e of tables.app_errors ?? []) yield `${e.at}  ${e.place}  ${e.message}\n`;
  }
  await shareFile('Caraxes problems.txt', lines());
}
