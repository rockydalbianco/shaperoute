import { Directory, File, Paths } from "expo-file-system";

/**
 * The pictures of the maps under the drawings (ADR-0131, TASK-502), kept as
 * JPEG files in the app's cache, so that a picture taken once is not taken
 * again when the app opens next. An index beside them says which picture
 * is which, in the order they were last used: past `MAX_PICTURES` or
 * `MAX_BYTES` the least used go. The phone may empty the cache: a picture
 * whose file is gone is taken again.
 *
 * When the phone will not write (full, no access), a picture stays in
 * memory as it came, a `data:` address, and only the last `MAX_IN_MEMORY`.
 */

/** At most this many pictures on the phone: about 120 KB each. */
export const MAX_PICTURES = 300;
/** And at most this many bytes. */
export const MAX_BYTES = 30 * 1024 * 1024;
/** The pictures kept in memory when they cannot be written. */
export const MAX_IN_MEMORY = 20;

/** The folder of the cache the pictures are in. */
export const MAP_PICTURES_FOLDER = "map-pictures";
const INDEX_FILE = "index.json";
const JPEG = "data:image/jpeg;base64,";

type Kept = { key: string; name: string; bytes: number };
type Entry = Kept & { uri: string };

/** The pictures on the phone, by key, the least used first; null until read. */
let kept: Map<string, Entry> | null = null;
/** The number of the next file: a picture taken again is another file. */
let next = 0;
/** The pictures that could not be written, the least used first. */
const inMemory = new Map<string, string>();
const forgotten = new Set<() => void>();

function folder(): Directory {
  return new Directory(Paths.cache, MAP_PICTURES_FOLDER);
}

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { key, name, bytes } = value as Record<string, unknown>;
  return (
    typeof key === "string" && typeof name === "string" && typeof bytes === "number"
  );
}

/** The index, read from the phone the first time it is needed. */
function index(): Map<string, Entry> {
  if (kept !== null) {
    return kept;
  }
  kept = new Map();
  try {
    const file = new File(folder(), INDEX_FILE);
    if (!file.exists) {
      return kept;
    }
    const data: unknown = JSON.parse(file.textSync());
    if (typeof data !== "object" || data === null) {
      return kept;
    }
    const { entries, next: after } = data as { entries?: unknown; next?: unknown };
    if (typeof after === "number" && Number.isInteger(after) && after >= 0) {
      next = after;
    }
    if (Array.isArray(entries)) {
      for (const entry of entries.filter(isKept)) {
        const picture = new File(folder(), entry.name);
        // The phone may have emptied the cache: that picture is taken again.
        if (picture.exists) {
          kept.set(entry.key, { ...entry, uri: picture.uri });
        }
      }
    }
  } catch {
    kept = new Map();
  }
  return kept;
}

function writeIndex(all: Map<string, Entry>): void {
  const entries: Kept[] = [...all.values()].map(({ key, name, bytes }) => ({
    key,
    name,
    bytes,
  }));
  const file = new File(folder(), INDEX_FILE);
  file.create({ overwrite: true });
  file.write(JSON.stringify({ next, entries }));
}

function deleteFile(name: string): void {
  try {
    const file = new File(folder(), name);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Left in the cache: the phone empties it in time.
  }
}

/** The least used go until the pictures are within both limits. */
function trim(all: Map<string, Entry>): void {
  let bytes = 0;
  all.forEach((entry) => {
    bytes += entry.bytes;
  });
  for (const entry of all.values()) {
    if (all.size <= MAX_PICTURES && bytes <= MAX_BYTES) {
      break;
    }
    all.delete(entry.key);
    bytes -= entry.bytes;
    deleteFile(entry.name);
  }
}

function keepInMemory(key: string, image: string): void {
  inMemory.delete(key);
  inMemory.set(key, image);
  while (inMemory.size > MAX_IN_MEMORY) {
    const [oldest] = inMemory.keys();
    inMemory.delete(oldest);
  }
}

/** The picture of `key` to show (a file's address, or a `data:` one), or
 * null when there is none yet. */
export function mapPictureOf(key: string): string | null {
  return index().get(key)?.uri ?? inMemory.get(key) ?? null;
}

/** `key` is on the screen again: its picture is the last to go. */
export function touchMapPicture(key: string): void {
  const all = index();
  const entry = all.get(key);
  if (entry !== undefined) {
    all.delete(key);
    all.set(key, entry);
  }
  const image = inMemory.get(key);
  if (image !== undefined) {
    keepInMemory(key, image);
  }
}

/**
 * Keeps the picture `image` (a JPEG `data:` address, as the map page gives
 * it) of `key` on the phone; the least used go past the limits.
 */
export function keepMapPicture(key: string, image: string): void {
  const all = index();
  if (!image.startsWith(JPEG)) {
    keepInMemory(key, image);
    return;
  }
  const base64 = image.slice(JPEG.length);
  try {
    const dir = folder();
    if (!dir.exists) {
      dir.create({ idempotent: true, intermediates: true });
    }
    const name = `${next}.jpg`;
    next += 1;
    const file = new File(dir, name);
    file.create({ overwrite: true });
    file.write(base64, { encoding: "base64" });
    const was = all.get(key);
    if (was !== undefined) {
      all.delete(key);
      deleteFile(was.name);
    }
    all.set(key, {
      key,
      name,
      bytes: Math.ceil((base64.length * 3) / 4),
      uri: file.uri,
    });
    inMemory.delete(key);
    trim(all);
    writeIndex(all);
  } catch {
    keepInMemory(key, image);
  }
}

/** Lets go of every picture, on the phone and in memory: with the data of
 * an account (ADR-0406), a map shows where the people it follows run. */
export function forgetMapPictures(): void {
  // `next` goes on: a picture taken again is never at an address shown before.
  kept = new Map();
  inMemory.clear();
  try {
    const dir = folder();
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Nothing to let go, or the phone will not: the index is gone anyway.
  }
  forgotten.forEach((listener) => listener());
}

/** Calls `listener` when every picture is let go. */
export function onMapPicturesForgotten(listener: () => void): () => void {
  forgotten.add(listener);
  return () => {
    forgotten.delete(listener);
  };
}

/** For tests: as if the app opened again, with what is on the phone. */
export function reopenMapPictures(): void {
  kept = null;
  next = 0;
  inMemory.clear();
}
