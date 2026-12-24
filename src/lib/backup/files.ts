import * as DocumentPicker from 'expo-document-picker';
import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { photoFile } from '../photoFiles';

const CHUNK = 512 * 1024;

// Writes the pieces to a file and offers it to the share sheet: Files, AirDrop,
// mail, wherever you keep it.
export async function shareFile(name: string, pieces: AsyncIterable<string>) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  try {
    const handle = file.open(FileMode.WriteOnly);
    const encoder = new TextEncoder();
    try {
      let buffer = '';
      for await (const piece of pieces) {
        buffer += piece;
        if (buffer.length < CHUNK) continue;
        await handle.writeBytes(encoder.encode(buffer));
        buffer = '';
      }
      if (buffer) await handle.writeBytes(encoder.encode(buffer));
    } finally {
      handle.close();
    }
    await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle: 'Keep your backup' });
  } finally {
    if (file.exists) file.delete();
  }
}

// Null when you closed the picker.
export async function pickFile(): Promise<{ read: (onText: (text: string) => Promise<void>) => Promise<void> } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0].uri);
  return {
    async read(onText) {
      const handle = file.open(FileMode.ReadOnly);
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const bytes = await handle.readBytes(CHUNK);
          if (!bytes.length) break;
          // A letter can be split over two chunks.
          await onText(decoder.decode(bytes, { stream: true }));
        }
        await onText(decoder.decode());
      } finally {
        handle.close();
        file.delete();
      }
    },
  };
}

export async function readPhoto(name: string): Promise<string | null> {
  const file = photoFile(name);
  return file.exists ? file.base64() : null;
}
