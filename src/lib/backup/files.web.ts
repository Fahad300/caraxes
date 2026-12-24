// The web preview downloads the file and reads it back from the browser.
import * as DocumentPicker from 'expo-document-picker';

import { photoUri } from '../photoFiles';

export async function shareFile(name: string, pieces: AsyncIterable<string>) {
  const parts: string[] = [];
  for await (const piece of pieces) parts.push(piece);
  const url = URL.createObjectURL(new Blob(parts));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export async function pickFile(): Promise<{ read: (onText: (text: string) => Promise<void>) => Promise<void> } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (picked.canceled) return null;
  const { file } = picked.assets[0];
  return { read: async (onText) => onText((await file?.text()) ?? '') };
}

export async function readPhoto(name: string): Promise<string | null> {
  return photoUri(name).split(',')[1] ?? null;
}
