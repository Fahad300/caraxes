import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Your photos, kept as files in the app's own folder: never uploaded by the app,
// and never part of what The Flame is sent. The phone's own backup, to iCloud or
// a computer, does include them.
//
// Only file names are stored in the data. iOS moves the app's folder when the
// app is updated, so a saved full path would stop working.
const folder = () => new Directory(Paths.document, 'photos');

// Large enough to look sharp full screen, a fraction of the camera's size.
const LONGEST_SIDE = 1800;

const newName = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.jpg`;

export const photoFile = (name: string) => new File(folder(), name);
// Puts a photo from a backup back under its own name.
export async function storePhoto(name: string, jpeg: string) {
  const file = photoFile(name);
  file.create({ intermediates: true, overwrite: true });
  await file.write(jpeg, { encoding: 'base64' });
}

export const photoUri = (name: string) => photoFile(name).uri;

// Copies a picked photo into the app and returns its name. Saving it again as
// a JPEG also drops what the camera wrote into it, such as the location.
export async function keepPhoto(uri: string): Promise<string> {
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = LONGEST_SIDE / Math.max(full.width, full.height);
  const image =
    scale < 1
      ? await ImageManipulator.manipulate(full)
          .resize({ width: Math.round(full.width * scale), height: Math.round(full.height * scale) })
          .renderAsync()
      : full;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });

  folder().create({ intermediates: true, idempotent: true });
  const name = newName();
  await new File(saved.uri).move(new File(folder(), name));
  return name;
}

// Best effort: a file left behind is harmless, a failed save is not.
export function removePhotos(names: readonly string[]) {
  for (const name of names) {
    try {
      const file = new File(folder(), name);
      if (file.exists) file.delete();
    } catch {
      // Nothing to tell the person: the entry itself was saved.
    }
  }
}

export function removeAllPhotos() {
  if (folder().exists) folder().delete();
}
