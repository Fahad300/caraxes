// The web preview has no app folder, so photos go into this browser's storage
// as small images. Only used to try the app in a browser (see photoFiles.ts).
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const PREFIX = 'caraxes:photo:';

export const photoUri = (name: string) => localStorage.getItem(PREFIX + name) ?? '';

export async function storePhoto(name: string, jpeg: string) {
  localStorage.setItem(PREFIX + name, `data:image/jpeg;base64,${jpeg}`);
}

export async function keepPhoto(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 700 }).renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  await storePhoto(name, base64?.replace(/^data:[^,]*,/, '') ?? '');
  return name;
}

export function removePhotos(names: readonly string[]) {
  for (const name of names) localStorage.removeItem(PREFIX + name);
}

export function removeAllPhotos() {
  removePhotos(Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length)));
}
