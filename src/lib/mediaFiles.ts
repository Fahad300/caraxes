// The pictures and clips of the exercises in your plan, kept on the phone so
// the technique is there in a gym without signal. Everything else still comes
// from the internet the first time you look at it.
import { Directory, File, Paths } from 'expo-file-system';

const folder = () => new Directory(Paths.document, 'technique');

// "https://host/a/b/0.jpg" is kept as "b-0.jpg"; clips end in ".mp4".
const nameFor = (url: string) => url.split('/').slice(-2).join('-').replace(/[^A-Za-z0-9._-]/g, '_');

let known: Set<string> | null = null;
const names = () => {
  if (!known) known = new Set(folder().exists ? folder().list().map((f) => f.name) : []);
  return known;
};

// Where to show it from: the phone if it is there, the internet otherwise.
export function localMedia(url: string): string {
  try {
    const name = nameFor(url);
    return names().has(name) ? new File(folder(), name).uri : url;
  } catch {
    return url;
  }
}

// Fetches what isn't here yet, one at a time, and drops what left the plan.
// Stops at the first failure: without signal the rest would fail too.
export async function keepMedia(urls: string[]): Promise<void> {
  const wanted = new Map(urls.map((url) => [nameFor(url), url]));
  folder().create({ intermediates: true, idempotent: true });
  for (const [name, url] of wanted) {
    if (names().has(name)) continue;
    // Under another name until it is whole, so half a clip is never played.
    const part = new File(folder(), `part-${name}`);
    if (part.exists) part.delete();
    await File.downloadFileAsync(url, part);
    await part.move(new File(folder(), name));
    names().add(name);
  }
  for (const file of folder().list()) {
    if (!(file instanceof File) || wanted.has(file.name)) continue;
    names().delete(file.name);
    file.delete();
  }
}

export function forgetMedia() {
  known = null;
  if (folder().exists) folder().delete();
}
