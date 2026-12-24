import { Directory, File } from 'expo-file-system';
import { defaultDatabaseDirectory } from 'expo-sqlite';

const folder = () => {
  const path = String(defaultDatabaseDirectory);
  return new Directory(path.startsWith('file://') ? path : `file://${path}`);
};

// "caraxes.db" becomes "damaged-<time>-caraxes.db", with its journal files.
export async function setAside(name: string) {
  const stamp = Date.now();
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const file = new File(folder(), name + suffix);
    if (file.exists) await file.move(new File(folder(), `damaged-${stamp}-${name}${suffix}`));
  }
}

export function forgetAside() {
  if (!folder().exists) return;
  for (const file of folder().list()) if (file instanceof File && file.name.startsWith('damaged-')) file.delete();
}
